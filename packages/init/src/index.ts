import type { PackageJson } from 'pkg-types'
import type { FetchOptions } from './npm'
import process from 'node:process'
import { logger } from '@weapp-tailwindcss/logger'
import { defu, setValue } from '@weapp-tailwindcss/shared'
import fs from 'fs-extra'
import path from 'pathe'
import { getDevDepsVersions } from './npm'

export interface CreateContextOptions {
  cwd: string
  pkgJsonBasename?: string
  cssEntryBasename?: string
  sourceGlob?: string
  fetchOptions?: FetchOptions
}

export async function createContext(options: Required<CreateContextOptions>) {
  const { cwd, pkgJsonBasename, cssEntryBasename, sourceGlob, fetchOptions } = options
  const pkgJsonPath = path.resolve(cwd, pkgJsonBasename)
  if (await fs.exists(pkgJsonPath)) {
    const pkgJson: PackageJson = await fs.readJson(pkgJsonPath)
    const versions = await getDevDepsVersions(fetchOptions)
    return {
      pkgJson,
      pkgJsonPath,
      cwd,
      versions,
      cssEntryBasename,
      sourceGlob,
    }
  }
  else {
    logger.warn('当前目录下不存在 `package.json` 文件，初始化脚本将被跳过，请执行 `pnpm init` 或手动创建 `package.json` 后重试 ')
  }
}

export type Context = Exclude<Awaited<ReturnType<typeof createContext>>, undefined>

export async function updatePackageJson(ctx: Context) {
  for (const [key, value] of Object.entries(ctx.versions)) {
    setValue(ctx.pkgJson, `devDependencies.${key}`, value)
  }
  await fs.writeJSON(ctx.pkgJsonPath, ctx.pkgJson, { spaces: 2 })
}

async function writeIfMissing(file: string, data: string) {
  if (await fs.exists(file)) {
    return false
  }
  await fs.outputFile(file, data)
  return true
}

export async function touchCssEntry(ctx: Context) {
  const data = `@import "tailwindcss";
@source "${ctx.sourceGlob}";
`
  return await writeIfMissing(path.resolve(ctx.cwd, ctx.cssEntryBasename), data)
}

export function getInitDefaults() {
  return {
    cwd: process.cwd(),
    cssEntryBasename: 'src/app.css',
    sourceGlob: './**/*.{html,js,ts,jsx,tsx,vue,wxml}',
    pkgJsonBasename: 'package.json',
  }
}

export async function init(options?: CreateContextOptions) {
  const opts = defu<
    Required<CreateContextOptions>,
    Partial<CreateContextOptions>[]
  >(options, getInitDefaults())
  const ctx = await createContext(opts)
  if (ctx) {
    await updatePackageJson(ctx)
    logger.success('`package.json` 文件修改完成！')
    if (await touchCssEntry(ctx)) {
      logger.success(`\`${ctx.cssEntryBasename}\` 文件创建完成！`)
    }
    logger.success('`weapp-tailwindcss` v5 初始化完成！请将 WeappTailwindcss() 注册到项目构建器，并确认入口 CSS 被实际引入。')
  }
}
