import path from 'node:path'
import { setImmediate } from 'node:timers/promises'
import { describe, expect, it, vi } from 'vitest'
import { setupWebpackV5Loaders } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-loaders'
import { createWebpackCssSourceCoordinator } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-loaders/css-source-coordinator'
import generationLoader from '@/bundlers/webpack/loaders/weapp-tw-css-generation-loader'
import rewriteLoader from '@/bundlers/webpack/loaders/weapp-tw-css-import-rewrite-loader'
import { resolveCompilationProfile } from '@/context/compilation-profile'

const generate = vi.hoisted(() => vi.fn())
vi.mock('@/context/generation', () => ({ generateTailwindV4Css: generate }))
vi.mock('@/project-sources', () => ({ resolveTailwindV4EntriesFromCssCached: async () => undefined }))

describe('Webpack 并发 CSS 模块登记', () => {
  it('同一配置下的生成并行执行，后续来源等待所有生成结束', async () => {
    const register = vi.fn()
    const { runCssGeneration, registerCssSource } = createWebpackCssSourceCoordinator(register)
    const release = Promise.withResolvers<void>()
    const first = runCssGeneration(() => release.promise)
    const second = runCssGeneration(async () => 'ready')
    const next = registerCssSource({ css: '.next{}' })
    await expect(second).resolves.toBe('ready')
    expect(register).not.toHaveBeenCalled()
    release.resolve()
    await Promise.all([first, next])
    expect(register).toHaveBeenCalledOnce()
  })

  it('登记与生成错误传给调用方，后续模块可以继续', async () => {
    const register = vi.fn().mockRejectedValueOnce(new Error('register failed'))
    const { runCssGeneration, registerCssSource } = createWebpackCssSourceCoordinator(register)
    await expect(registerCssSource({ css: '.a{}' })).rejects.toThrow('register failed')
    await expect(runCssGeneration(async () => { throw new Error('generate failed') })).rejects.toThrow('generate failed')
    await registerCssSource({ css: '.b{}' })
    await expect(runCssGeneration(async () => 'ok')).resolves.toBe('ok')
    expect(register).toHaveBeenCalledTimes(2)
  })

  it.each([rewriteLoader, generationLoader])('不让后到的来源使生成中的配置失效 %#', async (loader) => {
    const compiler = { webpack: {}, hooks: { compilation: { tap: vi.fn() } } }
    const options = {
      platform: 'lynx',
      generator: { target: 'web' },
      mainCssChunkMatcher: () => false,
    }
    const tailwindRuntime = { majorVersion: 4, options: { sources: [] as string[] } }
    const runtimeState = { tailwindRuntime, readyPromise: Promise.resolve() }
    const dispose = setupWebpackV5Loaders({
      compiler: compiler as any,
      options: options as any,
      runtimeState: runtimeState as any,
      weappTailwindcssPackageDir: '',
      shouldRewriteCssImports: true,
      registerAutoCssSource: ({ file }) => { tailwindRuntime.options.sources.push(file!) },
      getRuntimeSetInLoader: async () => new Set(),
      getClassSetInLoader: async () => {},
      getRuntimeWatchDependencies: () => ({ files: new Set(), contexts: new Set() }),
      debug: vi.fn(),
    })
    const entered = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    generate.mockImplementation(async ({ opts, runtimeState: owner }) => {
      const { isCurrent } = resolveCompilationProfile({ ...opts, tailwindRuntime }, owner)
      entered.resolve()
      await release.promise
      return isCurrent() ? { css: '.box{padding:16px}', classSet: new Set(), dependencies: [] } : undefined
    })
    const render = (resourcePath: string) => loader.call({
      _compiler: compiler,
      getOptions: () => ({ generateCss: true }),
      resourcePath: path.resolve(resourcePath),
    } as any, '.box { @apply p-[16px]; }')
    try {
      const first = render('reference.css')
      await entered.promise
      const second = render('another.css')
      await setImmediate()
      release.resolve()
      for (const css of await Promise.all([first, second])) {
        expect(css).toContain('padding:16px')
        expect(css).not.toContain('@apply')
      }
    }
    finally {
      release.resolve()
      dispose()
    }
  })
})
