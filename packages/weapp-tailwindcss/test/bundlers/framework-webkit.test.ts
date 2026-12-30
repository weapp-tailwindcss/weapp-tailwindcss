import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { postcss } from '@weapp-tailwindcss/postcss/transform'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCompilerContext } from '@/context'
import { generateTailwindV4Css } from '@/context/generation'
import { captureFrameworkPostcssOptions } from '@/generation/framework-postcss'

const properties = ['-webkit-tap-highlight-color', '-webkit-scrollbar', '-webkit-backdrop-filter', '-webkit-appearance', '-webkit-user-select']
const source = `@import "tailwindcss" source(none);
button {
  @apply mt-0 mr-0 mb-0 ml-0 box-border cursor-pointer rounded-none border-0 bg-transparent pt-0 pr-0 pb-0 pl-0 text-center align-top whitespace-nowrap outline-0;
  background-image: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  -webkit-appearance: none;
  appearance: none;

  &::after {
    content: none;
    @apply mt-0 mr-0 mb-0 ml-0 border-0 bg-transparent pt-0 pr-0 pb-0 pl-0;
  }

  &::before {
    content: none;
    @apply mt-0 mr-0 mb-0 ml-0 border-0 bg-transparent pt-0 pr-0 pb-0 pl-0;
  }
}
.other { user-select: none }
@media (min-width: 640px) { button { -webkit-tap-highlight-color: red !important; color: blue } }
`

describe.each(['graph', 'legacy'])('issue 1415 框架样式重放 %s', (mode) => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    { policy: undefined, list: undefined, keep: true },
    { policy: 'preserve', list: [] as string[], keep: true },
    { policy: 'preserve', list: properties, keep: true },
    { policy: 'compat', list: properties, keep: true },
    { policy: 'compat', list: [] as string[], keep: false },
  ] as const)('按来源保留全局 button 声明 $policy $list', async ({ policy, list, keep }) => {
    vi.stubEnv('WEAPP_TAILWINDCSS_COMPILER', mode)
    const directory = await mkdtemp(path.join(os.tmpdir(), 'weapp-1415-'))
    try {
      const file = path.join(directory, 'theme.css')
      await writeFile(file, source)
      const opts = createCompilerContext({
        appType: 'uni-app-vite',
        tailwindcssBasedir: process.cwd(),
        cssEntries: [file],
        platform: 'mp-weixin',
        cssRemoveProperty: true,
        cssOptions: {
          authorCssPolicy: policy,
          rem2rpx: false,
          preserveWebkitProperties: list,
        },
      })
      captureFrameworkPostcssOptions(opts, { plugins: [{
        postcssPlugin: 'test-framework-prefixes',
        Once(root: postcss.Root) {
          root.walkRules('.other', rule => {
            rule.prepend({ prop: '-webkit-user-select', value: 'none' })
            rule.prepend({ prop: '-webkit-transform', value: 'scale(1)' })
          })
        },
      }] })
      const result = await generateTailwindV4Css({
        opts,
        runtimeState: { tailwindRuntime: opts.tailwindRuntime, readyPromise: Promise.resolve() },
        runtime: new Set(['flex']),
        rawSource: source,
        file,
        cssStage: 'framework-processed',
        cssHandlerOptions: { majorVersion: 4, isMainChunk: true, sourceOptions: { sourceFile: file, cssEntries: [file] } },
        cssUserHandlerOptions: { majorVersion: 4, isMainChunk: false },
        styleHandler: opts.styleHandler,
        debug: () => {},
      })
      const root = postcss.parse(result!.css)
      const buttons: postcss.Rule[] = []
      const conditional: postcss.Rule[] = []
      root.walkRules('button', (rule) => {
        if (rule.parent?.type === 'atrule') {
          conditional.push(rule)
        }
        else if (rule.nodes.some(node => node.type === 'decl' && node.prop === 'touch-action')) {
          buttons.push(rule)
        }
      })
      expect(buttons.length).toBeGreaterThan(0)
      for (const rule of buttons) {
        const values = (prop: string) => rule.nodes.flatMap(node => node.type === 'decl' && node.prop === prop ? [node.value] : [])
        expect(values('-webkit-tap-highlight-color')).toEqual(keep ? ['transparent'] : [])
        expect(values('-webkit-user-select')).toEqual(keep ? ['none'] : [])
        expect(values('-webkit-appearance')).toEqual(keep ? ['none'] : [])
        expect(values('user-select')).toEqual(['none'])
        expect(values('appearance')).toEqual(['none'])
      }
      expect(conditional.some(rule => rule.nodes.some(node => node.type === 'decl' && node.prop === '-webkit-tap-highlight-color' && node.important && node.value === 'red'))).toBe(keep)
      expect(result!.css).toMatch(/button::after\s*\{[^}]*content:\s*none/)
      expect(result!.css).toMatch(/button::before\s*\{[^}]*content:\s*none/)
      expect(result!.css).not.toContain('@apply')
      expect(result!.css).not.toContain('-webkit-transform:')
      if (!list?.length) {
        expect(result!.css).not.toMatch(/\.other\s*\{[^}]*-webkit-user-select/)
      }
    }
    finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
