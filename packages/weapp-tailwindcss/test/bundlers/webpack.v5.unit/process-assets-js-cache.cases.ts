import type { LoaderModule } from './shared'
import { describe, expect, it, vi } from 'vitest'
import { createAssetsFromStore, createCompilerContextMock, createCompilerWithLoaderTracking, createContext, FakeConcatSource, path, setupWebpackV5UnitTest, testState, WeappTailwindcss } from './shared'
import { createHookHarness } from './v5-assets.hook-harness'

describe('bundlers/webpack WeappTailwindcss / process assets js cache', () => {
  setupWebpackV5UnitTest()
  it('uses the CSS loader boundary when postcss loader is missing', () => {
    const { compiler, getLoaderHandler } = createCompilerWithLoaderTracking()
    const plugin = new WeappTailwindcss()
    plugin.apply(compiler as any)

    const handler = getLoaderHandler()
    const module: LoaderModule = {
      loaders: [{ loader: '/path/css-loader.js' }],
    }
    handler?.({}, module)

    expect(module.loaders).toHaveLength(2)
    expect(module.loaders[0].loader).toBe(testState.currentContext.runtimeLoaderPath)
    expect(module.loaders[1].loader).toBe('/path/css-loader.js')
  })

  it('keeps separate cache entries for js and wxs assets', async () => {
    testState.currentContext = createContext({
      wxsMatcher: (file: string) => file.endsWith('.wxs'),
    })
    createCompilerContextMock.mockReturnValue(testState.currentContext)

    const processAssetsCallbacks: Array<(assets: Record<string, any>) => Promise<void>> = []
    let currentAssetStore: Record<string, string> = {}
    const updateAsset = vi.fn((file: string, source: FakeConcatSource) => {
      currentAssetStore[file] = source.toString()
    })
    const compilation = {
      compiler: { outputPath: path.resolve(process.cwd(), 'dist') },
      chunks: [{ id: 'main', hash: 'hash-1', files: ['index.js', 'index.wxs'] }],
      hooks: {
        processAssets: {
          tapPromise: (_options: unknown, handler: (assets: Record<string, any>) => Promise<void>) => {
            processAssetsCallbacks.push(handler)
          },
        },
      },
      updateAsset,
      getAsset(file: string) {
        const content = currentAssetStore[file]
        if (content === undefined) {
          return undefined
        }
        return {
          source: {
            source: () => content,
          },
        }
      },
    }
    const compiler = {
      webpack: {
        Compilation: {
          PROCESS_ASSETS_STAGE_SUMMARIZE: Symbol('stage'),
        },
        sources: {
          ConcatSource: FakeConcatSource,
        },
        NormalModule: {
          getCompilationHooks: vi.fn(() => ({
            loader: {
              tap: vi.fn(),
            },
          })),
        },
      },
      hooks: {
        normalModuleFactory: {
          tap: (_name: string, handler: (factory: any) => void) => {
            handler({
              hooks: {
                beforeResolve: {
                  tap: vi.fn(),
                },
              },
            })
          },
        },
        compilation: {
          tap: (_name: string, handler: (_compilation: any) => void) => {
            handler(compilation)
          },
        },
      },
    }

    const plugin = new WeappTailwindcss()
    plugin.apply(compiler as any)

    const html = '<view class="foo"></view>'
    const js = 'import { foo } from "./lib"; const cls = "beta"'
    const wxs = 'const x = require("./lib"); const cls = "beta"'
    const css = '.foo { color: red; }'

    const assetStore = {
      'index.wxml': html,
      'index.js': js,
      'index.wxs': wxs,
      'index.css': css,
    }
    currentAssetStore = assetStore
    const assetsRun = createAssetsFromStore(assetStore)
    await processAssetsCallbacks[0](assetsRun)

    expect(testState.currentContext.cache.has('index.js')).toBe(true)
    expect(testState.currentContext.cache.has('index.wxs')).toBe(true)
    expect(testState.currentContext.jsHandler).toHaveBeenCalledWith(
      js,
      expect.any(Set),
      expect.objectContaining({ experimentalJsFastPath: 'oxc', moduleGraph: undefined }),
    )

    const assetStoreSecond = {
      'index.wxml': html,
      'index.js': js,
      'index.wxs': wxs,
      'index.css': css,
    }
    currentAssetStore = assetStoreSecond
    const assetsSecondRun = createAssetsFromStore(assetStoreSecond)
    await processAssetsCallbacks[0](assetsSecondRun)

    const jsUpdates = updateAsset.mock.calls.filter(call => call[0] === 'index.js')
    const wxsUpdates = updateAsset.mock.calls.filter(call => call[0] === 'index.wxs')

    expect(jsUpdates).toHaveLength(2)
    expect(wxsUpdates).toHaveLength(2)
    expect(jsUpdates[0][1].toString()).toBe(`js:${js}`)
    expect(jsUpdates[1][1].toString()).toBe(`js:${js}`)
    expect(wxsUpdates[0][1].toString()).toBe(`js:${wxs}`)
    expect(wxsUpdates[1][1].toString()).toBe(`js:${wxs}`)
  })

  it('只对属于 chunk 的 JS 默认尝试原生转换，保留独立 JS 与 WXS 的处理方式', async () => {
    const context = createContext({ wxsMatcher: (file: string) => file.endsWith('.wxs') })
    const harness = createHookHarness({
      context,
      assetStore: {
        'view.js': 'const view = { className: "beta" }',
        'helper.js': 'const helper = { className: "beta" }',
        'logic.wxs': 'const logic = { className: "beta" }',
      },
      chunkFiles: ['view.js', 'logic.wxs'],
    })
    await harness.processAssets()
    for (const [name, nativeJsFastPath] of [['view', true], ['helper', false], ['logic', false]] as const) {
      expect(context.jsHandler).toHaveBeenCalledWith(
        `const ${name} = { className: "beta" }`,
        expect.any(Set),
        expect.objectContaining({ nativeJsFastPath }),
      )
    }
  })

  describe.each([false, true])('JS fast path with watchMode=%s', (watchMode) => {
    it.each([
      { configured: undefined, expected: 'oxc' },
      { configured: false, expected: false },
      { configured: true, expected: true },
      { configured: 'oxc', expected: 'oxc' },
    ] as const)('resolves $configured to $expected', async ({ configured, expected }) => {
      const context = createContext({ experimentalJsFastPath: configured })
      const js = 'const className = "beta"'
      const harness = createHookHarness({
        assetStore: { 'index.js': js },
        context,
        watchMode,
      })

      await harness.processAssets()

      expect(context.jsHandler).toHaveBeenCalledWith(
        js,
        expect.any(Set),
        expect.objectContaining({ experimentalJsFastPath: expected, nativeJsFastPath: expected !== false, generateMap: false }),
      )
    })
  })
})
