import type { Compiler, Configuration, WebpackPluginInstance } from 'webpack'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { expect, it, vi } from 'vitest'
import { resolveWebpackLoaderRuntime } from '@/bundlers/webpack/loaders/runtime-registry'

const require = createRequire(import.meta.url)
const consumer = createRequire(path.resolve(import.meta.dirname, '../../../../demo/web/react-rsbuild-tailwindcss-v4/package.json'))
const rsbuild = createRequire(consumer.resolve('@rsbuild/core'))
const { rspack, CssExtractRspackPlugin } = rsbuild('@rspack/core') as {
  rspack: (options: Configuration) => Compiler
  CssExtractRspackPlugin: { new (options: { filename: string }): WebpackPluginInstance, loader: string }
}
const { WeappTailwindcss, patchRspackConfig } = require('weapp-tailwindcss/rspack') as typeof import('@/rspack')
const stress = process.env['WEAPP_TW_RSPACK_STRESS'] === '1'
const chunks = stress ? 153 : 3
const modules = stress ? 673 : 7
const tsx = stress ? 284 : 4
const filename = (index: number) => `module-${index}.${index < tsx ? 'tsx' : 'js'}`

function moduleSource(index: number, probe = 'w-[7011px]') {
  const lines: string[] = []
  if (index === 0) {
    lines.push(`globalThis.revision = "revision-${probe.match(/\d+/)?.[0]}"`)
    lines.push('import "../theme.css"', `globalThis.probe = "${probe}"`)
  }
  if (index < chunks) {
    for (let child = chunks + index; child < modules; child += chunks) {
      lines.push(`import "./${filename(child)}"`)
    }
  }
  const utility = `w-[${index + 1}px]`
  const extra = index < 186 ? `hover:h-[${index + 1}px]` : ''
  lines.push(`globalThis.view${index} = { className: "${utility} ${extra} flex", url: "order/get_order_amount" }`)
  if (stress) {
    for (let row = 0; lines.join('\n').length < (index < tsx ? 3280 : 2930); row++) {
      lines.push(`globalThis.items${index}_${row} = { label: "Item-${index}-${row}", active: true, className: "${utility}" }`)
    }
  }
  return lines.join('\n')
}

async function prepare(root: string) {
  await mkdir(path.join(root, 'node_modules'))
  await symlink(path.dirname(require.resolve('tailwindcss/package.json')), path.join(root, 'node_modules', 'tailwindcss'), process.platform === 'win32' ? 'junction' : 'dir')
  await mkdir(path.join(root, 'views'))
  const theme = '@import "tailwindcss" source(none); @source "./views";'
  await writeFile(path.join(root, 'theme.css'), theme)
  let bytes = Buffer.byteLength(theme)
  for (let index = 0; index < modules; index++) {
    const source = moduleSource(index)
    bytes += Buffer.byteLength(source)
    await writeFile(path.join(root, 'views', filename(index)), source)
  }
  return bytes
}

function createCompiler(root: string, onStart: () => void) {
  const configuration: Configuration = {
    context: root,
    mode: 'production',
    entry: Object.fromEntries(Array.from({ length: chunks }, (_, i) => [`view-${i}`, `./views/${filename(i)}`])),
    cache: false,
    devtool: false,
    optimization: { splitChunks: false, minimize: false },
    output: { path: path.join(root, 'dist'), filename: '[name].js' },
    module: {
      rules: [
        { test: /\.tsx$/, use: ['builtin:swc-loader'] },
        { test: /\.css$/, use: [CssExtractRspackPlugin.loader, require.resolve('css-loader')] },
      ],
    },
    plugins: [
      new CssExtractRspackPlugin({ filename: 'theme.wxss' }),
      new WeappTailwindcss({
        appType: 'taro',
        tailwindcssBasedir: root,
        cssEntries: [path.join(root, 'theme.css')],
        generator: { target: 'weapp' },
        experimentalJsFastPath: 'oxc',
        onStart,
      }),
    ],
  }
  patchRspackConfig({ module: { rules: configuration.module!.rules! } })
  return rspack(configuration)
}

async function inspect(root: string, probe: string) {
  const output = path.join(root, 'dist')
  const assets = (await readdir(output)).filter(file => file.endsWith('.js')).sort()
  expect(assets).toHaveLength(chunks)
  const js = (await Promise.all(assets.map(file => readFile(path.join(output, file), 'utf8')))).join('\n')
  const css = await readFile(path.join(output, 'theme.wxss'), 'utf8')
  for (const token of [probe, 'w-_b1px_B', `w-_b${modules}px_B`]) {
    expect(js.includes(token), token).toBe(true)
    expect(css.includes(`.${token}`), token).toBe(true)
  }
  expect(js.includes('order/get_order_amount')).toBe(true)
  expect(js.includes('w-[1px]')).toBe(false)
  for (const previous of ['w-_b7011px_B', 'w-_b7012px_B', 'w-_b7013px_B']) {
    if (previous !== probe) {
      expect(js.includes(previous), previous).toBe(false)
      expect(css.includes(`.${previous}`), previous).toBe(false)
    }
  }
  return {
    jsBytes: Buffer.byteLength(js),
    cssBytes: Buffer.byteLength(css),
    hash: createHash('sha256').update(js).update(css).digest('hex'),
  }
}

it('Rspack 在同一轮复用 loader 的完整运行时集合，后续构建重新收集', async () => {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'weapp-rspack-')))
  let compiler: Compiler | undefined
  try {
    const bytes = await prepare(root)
    const extractions: number[] = []
    let finishMeasurement: (() => void) | undefined
    compiler = createCompiler(root, () => {
      const state = resolveWebpackLoaderRuntime(undefined, compiler)?.cssImportRewrite?.runtimeState
      if (state) {
        const extract = vi.spyOn(state.tailwindRuntime, 'extract')
        finishMeasurement = () => {
          extractions.push(extract.mock.calls.length)
          extract.mockRestore()
        }
      }
    })
    const hashes = new Set<string>()
    for (let run = 0; run < (stress ? 4 : 2); run++) {
      if (!stress && run === 1) {
        await writeFile(path.join(root, 'views', filename(0)), moduleSource(0, 'w-[7012px]'))
        compiler.inputFileSystem?.purge?.()
      }
      const start = performance.now()
      await new Promise<void>((resolve, reject) => compiler!.run((error, stats) => {
        if (error || stats?.hasErrors()) {
          reject(error ?? new Error(stats?.toString({ all: false, errors: true })))
        }
        else { resolve() }
      }))
      const duration = performance.now() - start
      finishMeasurement?.()
      finishMeasurement = undefined
      const output = await inspect(root, !stress && run === 1 ? 'w-_b7012px_B' : 'w-_b7011px_B')
      hashes.add(output.hash)
      if (stress) {
        process.stdout.write(`${JSON.stringify({ run, duration, bytes, chunks, ...output, maxRSS: process.resourceUsage().maxRSS, assetScans: extractions.at(-1) })}\n`)
      }
    }
    expect(hashes.size).toBe(stress ? 1 : 2)
    expect(extractions.length).toBe(stress ? 4 : 2)
    expect(extractions).toEqual(Array.from({ length: stress ? 4 : 2 }, () => 0))
  }
  finally {
    vi.restoreAllMocks()
    if (compiler) {
      await new Promise<void>((resolve, reject) => compiler!.close(error => error ? reject(error) : resolve()))
    }
    await rm(root, { recursive: true, force: true })
  }
}, 120_000)

function nextBuild() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((accept, fail) => {
    resolve = accept
    reject = fail
  })
  return { promise, reject, resolve }
}

it('Rspack watch 在同一进程连续替换类名并清除旧样式', async () => {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'weapp-rspack-watch-')))
  let compiler: Compiler | undefined
  let watcher: ReturnType<Compiler['watch']> | undefined
  try {
    await prepare(root)
    compiler = createCompiler(root, () => {})
    const file = path.join(root, 'views', filename(0))
    // 只接收本轮写入的原始 chunk，避免目录事件产生的额外回调被当成下一次构建。
    let expected = 'revision-7011'
    let current = false
    compiler.hooks.thisCompilation.tap('watch-revision', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'watch-revision', stage: -1000 }, () => {
        const raw = compilation.getAsset('view-0.js')?.source.source().toString()
        current = raw?.includes(expected) === true
      })
    })
    let pending = nextBuild()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      watcher = compiler.watch({ aggregateTimeout: 30 }, (error, stats) => {
        if (error || stats?.hasErrors()) {
          pending.reject(error ?? new Error(stats?.toString({ all: false, errors: true })))
        }
        else if (stats && current) {
          pending.resolve()
        }
      })
      for (const width of [7011, 7012, 7013]) {
        expected = `revision-${width}`
        current = false
        const start = performance.now()
        timer = setTimeout(() => pending.reject(new Error(`Rspack watch 未完成第 ${width} 轮构建`)), 30_000)
        if (width !== 7011) {
          await writeFile(file, moduleSource(0, `w-[${width}px]`))
        }
        await pending.promise
        clearTimeout(timer)
        const duration = performance.now() - start
        const output = await inspect(root, `w-_b${width}px_B`)
        if (stress) {
          process.stdout.write(`${JSON.stringify({ width, duration, ...output })}\n`)
        }
        pending = nextBuild()
      }
    }
    finally {
      clearTimeout(timer)
    }
  }
  finally {
    if (watcher) {
      await new Promise<void>((resolve, reject) => watcher!.close(error => error ? reject(error) : resolve()))
    }
    if (compiler) {
      await new Promise<void>((resolve, reject) => compiler!.close(error => error ? reject(error) : resolve()))
    }
    await rm(root, { recursive: true, force: true })
  }
}, 120_000)
