import type { IStyleHandlerOptions } from '@weapp-tailwindcss/postcss/types'
import { describe, expect, it } from 'vitest'
import { shouldUseGeneratorForCurrentCss } from '@/generation/generation-helpers'
import { isOrdinaryCssLayerSource } from '@/generation/ordinary-layer'

describe('普通 CSS 图层不触发整仓生成', () => {
  it.each([
    '/* @layer components; */ .button { color: red; }',
    '.button::before { content: "@layer components;"; }',
    '.button { --example: "@layer utilities"; }',
  ])('注释和声明字符串里的图层文本不改变生成决策 %s', (rawSource) => {
    expect(isOrdinaryCssLayerSource(rawSource)).toBe(false)
    expect(shouldUseGeneratorForCurrentCss(4, { isMainChunk: true } as IStyleHandlerOptions, {
      forceGenerator: true,
      hasGeneratedCss: false,
      hasGeneratedMarkers: false,
      hasSourceDirectives: false,
      rawSource,
      target: 'weapp',
    })).toBe(true)
  })

  it('已生成样式里的图层仍按生成结果处理', () => {
    const rawSource = '/*! tailwindcss v4.1.0 */\n@layer utilities { .flex { display: flex; } }'
    expect(isOrdinaryCssLayerSource(rawSource)).toBe(false)
    expect(shouldUseGeneratorForCurrentCss(4, { isMainChunk: false } as IStyleHandlerOptions, {
      forceGenerator: false,
      hasGeneratedCss: true,
      hasGeneratedMarkers: true,
      hasSourceDirectives: false,
      rawSource,
      target: 'weapp',
    })).toBe(true)
  })

  it('主 chunk 上的普通图层不会因为共享 sourceCss 再生成', () => {
    const cssHandlerOptions = {
      isMainChunk: true,
      sourceOptions: {
        sourceCss: '@import "tailwindcss";',
      },
    } as IStyleHandlerOptions

    expect(shouldUseGeneratorForCurrentCss(4, cssHandlerOptions, {
      configuredCssSourceCount: 2,
      forceGenerator: true,
      hasGeneratedCss: false,
      hasGeneratedMarkers: false,
      hasSourceDirectives: false,
      rawSource: '@layer uni-field-selection;',
      runtimeCandidateCount: 20,
      target: 'weapp',
    })).toBe(false)
  })

  it('带 @apply 的图层和真正的 Tailwind 入口仍然生成', () => {
    expect(shouldUseGeneratorForCurrentCss(4, { isMainChunk: true } as IStyleHandlerOptions, {
      hasGeneratedCss: false,
      hasGeneratedMarkers: false,
      hasSourceDirectives: false,
      rawSource: '@layer components { .button { @apply flex; } }',
      target: 'weapp',
    })).toBe(true)

    expect(shouldUseGeneratorForCurrentCss(4, { isMainChunk: true } as IStyleHandlerOptions, {
      hasGeneratedCss: false,
      hasGeneratedMarkers: false,
      hasSourceDirectives: true,
      rawSource: '@import "tailwindcss";\n@layer base { button { display: none; } }',
      target: 'weapp',
    })).toBe(true)
  })
})
