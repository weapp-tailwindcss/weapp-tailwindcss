import type { TemplateCatalogDependencyUpdate } from './template-workspace-config'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { execa } from 'execa'
import { minVersion } from 'semver'
import { parse as parseYaml } from 'yaml'
import { resolveWeappViteTemplateVersion } from './template-framework-versions'
import { ROOT } from './template-utils'
import {
  resolveTemplateCatalogRange,

  updateTemplateWorkspaceConfig,
} from './template-workspace-config'

type PackageJson = Record<string, unknown> & {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  engines?: Record<string, string>
  packageManager?: string
  pnpm?: Record<string, unknown>
}

type CommandEnv = Record<string, string | undefined>

interface TargetPackage {
  name: string
  version: string
  range: string
  addIfMissing?: 'dependencies' | 'devDependencies'
  forceInclude?: boolean
}

interface TailwindResolution {
  targets: TargetPackage[]
  removePackages: string[]
}

const TEMPLATES_DIR = path.join(ROOT, 'templates')
const TEMP_LOCK_ROOT = path.join(os.tmpdir(), 'weapp-tailwindcss-template-locks')
const LOCK_UPDATE_TIMEOUT_MS = 30 * 60_000
const COPY_IGNORE_DIRS = new Set(['node_modules', '.git', '.idea', '.turbo', 'dist'])
const LEGACY_LOCKFILES = ['yarn.lock', 'package-lock.json', 'npm-shrinkwrap.json']
const tailwindVersionCache = new Map<string, string>()
const ROOT_PNPM_PACKAGE_MANAGER = readRootPnpmPackageManager()

interface RootWorkspaceConfig {
  catalogs?: Record<string, Record<string, string>>
}

function buildCommandEnv(overrides: CommandEnv = {}): NodeJS.ProcessEnv {
  const baseEnv: NodeJS.ProcessEnv = { ...process.env }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete baseEnv[key]
    }
    else {
      baseEnv[key] = value
    }
  }
  return baseEnv
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

function readRootPnpmPackageManager(): string | null {
  const pkgPath = path.join(ROOT, 'package.json')
  if (!existsSync(pkgPath)) {
    return null
  }
  try {
    const content = readFileSync(pkgPath, 'utf8')
    const pkg = JSON.parse(content) as { packageManager?: string }
    if (typeof pkg.packageManager === 'string' && pkg.packageManager.startsWith('pnpm')) {
      return pkg.packageManager
    }
  }
  catch {
    // 忽略读取失败，按未配置处理
  }
  return null
}

function readRootNodeEngineRange(): string | null {
  const pkgPath = path.join(ROOT, 'package.json')
  if (!existsSync(pkgPath)) {
    return null
  }
  try {
    const content = readFileSync(pkgPath, 'utf8')
    const pkg = JSON.parse(content) as { engines?: { node?: string } }
    return typeof pkg.engines?.node === 'string' ? pkg.engines.node : null
  }
  catch {
    return null
  }
}

function readWorkspacePackageVersion(relativeDir: string): string {
  const pkgPath = path.join(ROOT, relativeDir, 'package.json')
  const pkgRaw = readFileSync(pkgPath, 'utf8')
  const pkg = JSON.parse(pkgRaw) as { version: string }
  return pkg.version
}

const MERGE_PACKAGE = {
  name: '@weapp-tailwindcss/merge',
  version: readWorkspacePackageVersion(path.join('packages-runtime', 'merge')),
} as const

const WEAPP_TAILWINDCSS_PACKAGE = {
  name: 'weapp-tailwindcss',
  version: readWorkspacePackageVersion(path.join('packages', 'weapp-tailwindcss')),
} as const

const POSTCSS_PACKAGE = {
  name: '@weapp-tailwindcss/postcss',
  version: readWorkspacePackageVersion(path.join('packages', 'postcss')),
} as const

const RELEASE_AGE_EXCLUDE_PACKAGES = [WEAPP_TAILWINDCSS_PACKAGE, POSTCSS_PACKAGE]
const WEAPP_VITE_RELEASE_AGE_EXCLUDES = [
  'weapp-vite',
  'wevu',
  '@weapp-vite/*',
  '@weapp-core/*',
  '@wevu/*',
]

const MERGE_PACKAGE_NAMES = [MERGE_PACKAGE.name] as const

async function fetchVersionForMajor(pkgName: string, major: number): Promise<string> {
  const cacheKey = `${pkgName}@${major}`
  const cached = tailwindVersionCache.get(cacheKey)
  if (cached) {
    return cached
  }
  const { stdout } = await execa('pnpm', ['view', `${pkgName}@^${major}`, 'version', '--json'], {
    cwd: ROOT,
    timeout: 60_000,
    killSignal: 'SIGTERM',
    env: buildCommandEnv(),
  })
  const data = JSON.parse(stdout) as string | string[]
  const version = Array.isArray(data) ? data.at(-1) : data
  if (!version) {
    throw new Error(`未获取到 ${pkgName}@^${major} 的版本信息`)
  }
  tailwindVersionCache.set(cacheKey, version)
  return version
}

function readRootCatalogTarget(catalogName: string, packageName: string): { range: string, version: string } {
  const workspacePath = path.join(ROOT, 'pnpm-workspace.yaml')
  const workspace = parseYaml(readFileSync(workspacePath, 'utf8')) as RootWorkspaceConfig
  const range = workspace.catalogs?.[catalogName]?.[packageName]
  const version = range ? minVersion(range)?.version : undefined
  if (!range || !version) {
    throw new Error(`根目录 catalog ${catalogName}.${packageName} 缺少有效版本范围`)
  }
  return { range, version }
}

async function resolveBaseTargets(): Promise<TargetPackage[]> {
  const typescriptVersion = await fetchVersionForMajor('typescript', 6)
  const weappIdeCli = readRootCatalogTarget('weappIdeCli', 'weapp-ide-cli')
  const weappVite = readRootCatalogTarget('weappVite', 'weapp-vite')
  const sass = readRootCatalogTarget('sass195', 'sass')
  const sassEmbedded = readRootCatalogTarget('sass195', 'sass-embedded')
  await resolveWeappViteTemplateVersion(async () => weappVite.version)
  return [
    {
      name: WEAPP_TAILWINDCSS_PACKAGE.name,
      version: WEAPP_TAILWINDCSS_PACKAGE.version,
      range: `^${WEAPP_TAILWINDCSS_PACKAGE.version}`,
      addIfMissing: 'devDependencies',
    },
    {
      name: 'weapp-ide-cli',
      version: weappIdeCli.version,
      range: weappIdeCli.range,
    },
    {
      name: 'weapp-vite',
      version: weappVite.version,
      range: weappVite.range,
    },
    {
      name: 'sass',
      version: sass.version,
      range: sass.range,
    },
    {
      name: 'sass-embedded',
      version: sassEmbedded.version,
      range: sassEmbedded.range,
    },
    {
      name: 'typescript',
      version: typescriptVersion,
      range: `^${typescriptVersion}`,
    },
  ]
}

const INDENT_RE = /\n(\s+)\S/u

function detectIndentation(source: string): string | number {
  const match = source.match(INDENT_RE)
  if (match) {
    const indent = match[1]!
    if (indent.includes('\t')) {
      return '\t'
    }
    const spaces = indent.length
    if (spaces > 0) {
      return Math.min(spaces, 2)
    }
  }
  return 2
}

function buildVersionRange(current: string | undefined, target: TargetPackage): string {
  const targetVersion = target.version
  if (!current) {
    return target.range
  }
  const trimmed = current.trim()

  if (trimmed.startsWith('workspace:') || trimmed.startsWith('catalog:')) {
    return trimmed
  }

  const prefix = trimmed.startsWith('~')
    ? '~'
    : trimmed.startsWith('^')
      ? '^'
      : trimmed.startsWith('>=')
        ? '>='
        : trimmed.startsWith('*')
          ? '*'
          : ''

  if (prefix === '>=' || prefix === '*') {
    return `${prefix}${targetVersion}`
  }

  if (prefix === '' && target.range.startsWith('workspace:')) {
    return target.range
  }

  return `${prefix || ''}${targetVersion}`
}

function hasPackageReference(pkg: PackageJson, name: string): boolean {
  const deps = pkg.dependencies ?? {}
  const devDeps = pkg.devDependencies ?? {}
  return Boolean((deps as Record<string, string>)[name] ?? (devDeps as Record<string, string>)[name])
}

function removePackageReferences(pkg: PackageJson, names: string[]): boolean {
  if (!names.length) {
    return false
  }
  let changed = false
  for (const field of ['dependencies', 'devDependencies'] as const) {
    const section = pkg[field]
    if (!section || typeof section !== 'object') {
      continue
    }
    const typedSection = section as Record<string, string>
    let sectionChanged = false
    for (const name of names) {
      if (name in typedSection) {
        delete typedSection[name]
        changed = true
        sectionChanged = true
      }
    }
    if (sectionChanged && Object.keys(typedSection).length === 0) {
      delete pkg[field]
    }
  }
  return changed
}

function collectMergePackagesToRemove(pkg: PackageJson, keep?: string): string[] {
  return MERGE_PACKAGE_NAMES.filter(name => name !== keep && hasPackageReference(pkg, name))
}

function ensureSection(pkg: PackageJson, field: 'dependencies' | 'devDependencies'): Record<string, string> {
  const section = pkg[field]
  if (section && typeof section === 'object') {
    return section as Record<string, string>
  }
  const created: Record<string, string> = {}
  pkg[field] = created
  return created
}

function removeLegacyPnpmOnlyBuiltDependencies(pkg: PackageJson): boolean {
  const config = pkg.pnpm
  if (!config || typeof config !== 'object' || !('onlyBuiltDependencies' in config)) {
    return false
  }

  delete config.onlyBuiltDependencies
  if (Object.keys(config).length === 0) {
    delete pkg.pnpm
  }
  return true
}

function updateDependencyRange(
  pkg: PackageJson,
  targets: TargetPackage[],
): { changed: boolean, touched: TargetPackage[] } {
  let updated = false
  const touched = new Map<string, TargetPackage>()
  for (const field of ['dependencies', 'devDependencies'] as const) {
    const section = pkg[field]
    if (!section || typeof section !== 'object') {
      continue
    }
    const typedSection = section as Record<string, string>
    for (const target of targets) {
      if (!(target.name in typedSection)) {
        continue
      }
      const current = typedSection[target.name]
      const next = buildVersionRange(current, target)
      if (current !== next) {
        typedSection[target.name] = next
        updated = true
        touched.set(target.name, target)
      }
    }
  }

  for (const target of targets) {
    const existsInDeps = hasPackageReference(pkg, target.name)
    if (existsInDeps) {
      continue
    }
    if (target.addIfMissing) {
      const newSection = ensureSection(pkg, target.addIfMissing)
      if (newSection[target.name] !== target.range) {
        newSection[target.name] = target.range
        updated = true
        touched.set(target.name, target)
      }
    }
  }
  return {
    changed: updated,
    touched: [...touched.values()],
  }
}

function filterTargetsForPackage(pkg: PackageJson, targets: TargetPackage[]): TargetPackage[] {
  return targets.filter(target => target.forceInclude || hasPackageReference(pkg, target.name))
}

function dedupeTargets(targets: TargetPackage[]): TargetPackage[] {
  const map = new Map<string, TargetPackage>()
  targets.forEach((target) => {
    map.set(target.name, target)
  })
  return [...map.values()]
}

function getPackageRange(pkg: PackageJson, name: string): string | undefined {
  const deps = pkg.dependencies ?? {}
  if (name in deps) {
    return deps[name]
  }
  const devDeps = pkg.devDependencies ?? {}
  if (name in devDeps) {
    return devDeps[name]
  }
  return undefined
}

function collectCatalogUpdates(pkg: PackageJson, targets: TargetPackage[]): TemplateCatalogDependencyUpdate[] {
  const updates = new Map<string, TemplateCatalogDependencyUpdate>()
  for (const target of targets) {
    for (const field of ['dependencies', 'devDependencies'] as const) {
      const range = pkg[field]?.[target.name]
      if (!range?.startsWith('catalog:')) {
        continue
      }
      const catalogName = range.slice('catalog:'.length) || 'default'
      const key = `${catalogName}\u0000${target.name}`
      updates.set(key, { catalogName, packageName: target.name, range: target.range })
    }
  }
  return [...updates.values()]
}

function isExternalSpecifier(range: string): boolean {
  return range.startsWith('npm:') || range.startsWith('catalog:')
}

function resolveCatalogRange(templateWorkspace: string, range: string, packageName: string): string | undefined {
  if (!range.startsWith('catalog:')) {
    return range
  }
  return resolveTemplateCatalogRange(templateWorkspace, packageName, range)
}

async function resolveTailwindTargets(pkg: PackageJson, templateWorkspace: string): Promise<TailwindResolution> {
  const declaredRange = getPackageRange(pkg, 'tailwindcss')
  const range = declaredRange ? resolveCatalogRange(templateWorkspace, declaredRange, 'tailwindcss') : undefined
  if (declaredRange?.startsWith('catalog:') && !range) {
    return {
      targets: [],
      removePackages: [],
    }
  }
  if (!range || isExternalSpecifier(range)) {
    return {
      targets: [],
      removePackages: collectMergePackagesToRemove(pkg),
    }
  }
  const min = minVersion(range)
  if (!min) {
    return {
      targets: [],
      removePackages: collectMergePackagesToRemove(pkg),
    }
  }
  const major = min.major

  if (major === 3) {
    throw new Error('模板维护链路仅支持 Tailwind CSS v4，请先移除 Tailwind CSS v3 模板。')
  }

  if (major === 4) {
    const unsupportedPlugins = ['@tailwindcss/postcss', '@tailwindcss/vite']
      .filter(name => hasPackageReference(pkg, name))
    if (unsupportedPlugins.length > 0) {
      throw new Error(`模板样式生成必须由 weapp-tailwindcss 接管，请移除：${unsupportedPlugins.join('、')}`)
    }

    const version = await fetchVersionForMajor('tailwindcss', 4)
    const targets: TargetPackage[] = [
      {
        name: 'tailwindcss',
        version,
        range: `^${version}`,
      },
    ]

    targets.push({
      name: MERGE_PACKAGE.name,
      version: MERGE_PACKAGE.version,
      range: `^${MERGE_PACKAGE.version}`,
      addIfMissing: 'dependencies',
    })

    return {
      targets,
      removePackages: collectMergePackagesToRemove(pkg, MERGE_PACKAGE.name),
    }
  }

  return {
    targets: [],
    removePackages: collectMergePackagesToRemove(pkg),
  }
}

async function resolveBabelTargets(pkg: PackageJson, templateWorkspace: string): Promise<TargetPackage[]> {
  const names = new Set<string>()
  for (const field of ['dependencies', 'devDependencies'] as const) {
    for (const name of Object.keys(pkg[field] ?? {})) {
      if (name.startsWith('@babel/')) {
        names.add(name)
      }
    }
  }

  return Promise.all([...names].map(async (name) => {
    const declaredRange = getPackageRange(pkg, name)
    const range = declaredRange ? resolveCatalogRange(templateWorkspace, declaredRange, name) : undefined
    const minimum = range && !isExternalSpecifier(range) ? minVersion(range) : null
    if (!minimum) {
      return null
    }
    const version = await fetchVersionForMajor(name, minimum.major)
    return {
      name,
      version,
      range: `^${version}`,
    }
  })).then(targets => targets.filter((target): target is TargetPackage => target !== null))
}

async function runCommand(
  command: string,
  args: string[],
  cwd: string,
  {
    allowFailure = false,
    env,
    timeoutMs,
  }: { allowFailure?: boolean, env?: CommandEnv, timeoutMs?: number } = {},
): Promise<boolean> {
  try {
    await execa(command, args, {
      cwd,
      stdio: 'inherit',
      env: buildCommandEnv({
        CI: '1',
        ...(env ?? {}),
      }),
      timeout: timeoutMs,
      killSignal: 'SIGTERM',
    })
    return true
  }
  catch (error) {
    if (allowFailure) {
      return false
    }
    if (error instanceof Error) {
      throw new Error(`${command} ${args.join(' ')} 执行失败：${error.message}`)
    }
    throw error
  }
}

function getLockfileName(): string {
  return 'pnpm-lock.yaml'
}

function shouldUpdateLockfile(templateDir: string, manifestChanged: boolean): boolean {
  if (manifestChanged) {
    return true
  }
  const lockPath = path.join(templateDir, getLockfileName())
  return !existsSync(lockPath)
}

function shouldCopyEntry(templateDir: string, source: string): boolean {
  if (source === templateDir) {
    return true
  }
  const relative = path.relative(templateDir, source)
  if (!relative || relative.startsWith('..')) {
    return true
  }
  const segments = relative.split(path.sep).filter(Boolean)
  return !segments.some(segment => COPY_IGNORE_DIRS.has(segment))
}

function createTemplateSandbox(templateDir: string): { directory: string, cleanup: () => void } {
  ensureDir(TEMP_LOCK_ROOT)
  const prefix = path.join(TEMP_LOCK_ROOT, `${path.basename(templateDir)}-`)
  const tempRoot = mkdtempSync(prefix)
  const sandboxDir = path.join(tempRoot, 'template')
  cpSync(templateDir, sandboxDir, {
    recursive: true,
    filter: source => shouldCopyEntry(templateDir, source),
  })
  return {
    directory: sandboxDir,
    cleanup: () => {
      rmSync(tempRoot, { recursive: true, force: true })
    },
  }
}

async function regenerateLockfile(templateDir: string): Promise<boolean> {
  const { directory, cleanup } = createTemplateSandbox(templateDir)
  const relative = path.relative(ROOT, templateDir) || templateDir
  try {
    const success = await runCommand(
      'pnpm',
      ['install', '--lockfile-only', '--ignore-scripts'],
      directory,
      { allowFailure: true, timeoutMs: LOCK_UPDATE_TIMEOUT_MS },
    )

    if (!success) {
      console.warn(`跳过为 ${relative} 更新 ${getLockfileName()}，请在联网环境中手动刷新锁文件。`)
      return false
    }

    const lockName = getLockfileName()
    const generated = path.join(directory, lockName)
    if (!existsSync(generated)) {
      console.warn(`未能在隔离环境中生成 ${lockName}，请在 ${relative} 内手动运行包管理器更新锁文件。`)
      return false
    }

    const content = readFileSync(generated, 'utf8')
    writeFileSync(path.join(templateDir, lockName), content)
    return true
  }
  finally {
    cleanup()
  }
}

function removeLegacyLockfiles(templateDir: string): boolean {
  let changed = false
  for (const lockName of LEGACY_LOCKFILES) {
    const lockPath = path.join(templateDir, lockName)
    if (existsSync(lockPath)) {
      rmSync(lockPath, { force: true })
      changed = true
    }
  }
  return changed
}

async function processTemplate(
  templateName: string,
  baseTargets: TargetPackage[],
  summary: Set<string>,
): Promise<boolean> {
  const templateDir = path.join(TEMPLATES_DIR, templateName)
  const pkgPath = path.join(templateDir, 'package.json')
  if (!existsSync(pkgPath)) {
    return false
  }

  const raw = readFileSync(pkgPath, 'utf8')
  const indent = detectIndentation(raw)
  const pkg = JSON.parse(raw) as PackageJson
  const workspaceConfigPath = path.join(templateDir, 'pnpm-workspace.yaml')
  const workspaceConfig = existsSync(workspaceConfigPath)
    ? readFileSync(workspaceConfigPath, 'utf8')
    : ''
  const tailwindResolution = await resolveTailwindTargets(pkg, workspaceConfig)
  const babelTargets = await resolveBabelTargets(pkg, workspaceConfig)
  const relevantTargets = dedupeTargets([
    ...filterTargetsForPackage(pkg, baseTargets),
    ...tailwindResolution.targets,
    ...babelTargets,
  ])
  const catalogUpdates = collectCatalogUpdates(pkg, relevantTargets)
  let packageManagerChanged = false
  if (ROOT_PNPM_PACKAGE_MANAGER && pkg.packageManager !== ROOT_PNPM_PACKAGE_MANAGER) {
    pkg.packageManager = ROOT_PNPM_PACKAGE_MANAGER
    packageManagerChanged = true
  }

  let nodeEngineChanged = false
  const rootNodeEngineRange = readRootNodeEngineRange()
  if (rootNodeEngineRange && hasPackageReference(pkg, 'weapp-ide-cli')) {
    const engines = pkg.engines ?? {}
    if (engines.node !== rootNodeEngineRange) {
      pkg.engines = { ...engines, node: rootNodeEngineRange }
      nodeEngineChanged = true
    }
  }

  const removalChanged = removePackageReferences(pkg, tailwindResolution.removePackages)
  const { changed: rangeChanged, touched: changedTargets } = updateDependencyRange(pkg, relevantTargets)
  const depsChanged = removalChanged || rangeChanged
  const pnpmChanged = removeLegacyPnpmOnlyBuiltDependencies(pkg)

  if (depsChanged || pnpmChanged || packageManagerChanged || nodeEngineChanged) {
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, indent)}\n`)
  }

  let workspaceConfigChanged = false
  if (existsSync(workspaceConfigPath)) {
    const requiredExcludes = hasPackageReference(pkg, 'weapp-vite')
      ? WEAPP_VITE_RELEASE_AGE_EXCLUDES
      : []
    const result = updateTemplateWorkspaceConfig(
      workspaceConfig,
      RELEASE_AGE_EXCLUDE_PACKAGES,
      requiredExcludes,
      catalogUpdates,
    )
    if (result.changed) {
      writeFileSync(workspaceConfigPath, result.content)
      workspaceConfigChanged = true
    }
  }

  let lockUpdated = false
  const legacyLockRemoved = removeLegacyLockfiles(templateDir)

  if (shouldUpdateLockfile(templateDir, depsChanged || packageManagerChanged || workspaceConfigChanged)) {
    console.log(`更新 ${templateName} 的锁文件（pnpm）...`)
    lockUpdated = await regenerateLockfile(templateDir)
  }

  if (rangeChanged) {
    changedTargets.forEach(target => summary.add(`${target.name}@${target.range}`))
  }

  return depsChanged || pnpmChanged || lockUpdated || legacyLockRemoved || packageManagerChanged || nodeEngineChanged || workspaceConfigChanged
}

async function main(): Promise<void> {
  if (!existsSync(TEMPLATES_DIR)) {
    console.error(`未找到 ${TEMPLATES_DIR} 目录。`)
    process.exit(1)
  }

  const baseTargets = await resolveBaseTargets()
  const entries = readdirSync(TEMPLATES_DIR, { withFileTypes: true })
  const updated: string[] = []
  const summary = new Set<string>()
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue
    }
    const name = entry.name
    try {
      if (await processTemplate(name, baseTargets, summary)) {
        updated.push(name)
      }
    }
    catch (error) {
      if (error instanceof Error) {
        error.message = `处理 ${name} 失败：${error.message}`
        throw error
      }
      throw new Error(`处理 ${name} 失败：${String(error)}`)
    }
  }

  if (updated.length === 0) {
    console.log('所有模板已是最新版本，无需更新。')
  }
  else {
    const summaryText = summary.size > 0 ? [...summary].join(', ') : '依赖'
    console.log(`\n已更新以下模板的 ${summaryText}:`)
    updated.forEach((name) => {
      console.log(` - ${name}`)
    })
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
