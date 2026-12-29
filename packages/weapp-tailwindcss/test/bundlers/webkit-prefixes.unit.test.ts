import { postcss } from '@weapp-tailwindcss/postcss/transform'
import { describe, expect, it, vi } from 'vitest'
import { finalizeTracedWebpackCssAsset, finalizeWebpackCssAssetOutputSource, finalizeWebpackCssAssetSource } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/pipeline-helpers/finalize'
import { finalizeWebpackGeneratedCssResult, restoreMissingWebkitDeclarations } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/generated-css-result'
import { finalizeMiniProgramUserCssAssetSource } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/pipeline-helpers/memory-trace'
import { createCompilerContext } from '@/context'
import { finalizeMiniProgramGeneratorCss } from '@/generation/generation-helpers/preflight'

const source = '.issue-1286{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-tap-highlight-color:transparent;-webkit-appearance:none}'

describe('Issue 1286 final CSS boundaries', () => {
  it.each([false, true])('preserves custom properties in Webpack assets (generated: %s)', (generatedCss) => {
    const context = createCompilerContext({
      cssOptions: { cssPreflight: false, preserveWebkitProperties: ['-webkit-tap-highlight-color'] },
    })
    const finalized = finalizeWebpackCssAssetSource(source, context, false, { generatedCss, cssPreflight: false })
    expect(finalized).toContain('-webkit-font-smoothing:antialiased')
    expect(finalized).toContain('-webkit-tap-highlight-color:transparent')
    if (generatedCss) {
      expect(finalized).not.toContain('-webkit-appearance')
    }
    else {
      expect(finalized).toContain('-webkit-appearance:none')
    }
    expect(finalizeWebpackCssAssetOutputSource(finalized, context, false)).toContain('-webkit-tap-highlight-color:transparent')
  })

  it('preserves custom properties when finalizing traced author assets', () => {
    const context = createCompilerContext({
      cssSourceTrace: true,
      cssOptions: { cssPreflight: false, preserveWebkitProperties: ['-webkit-tap-highlight-color'] },
    })
    expect(finalizeMiniProgramUserCssAssetSource(source, context, false, { cssPreflight: false })).toContain('-webkit-tap-highlight-color:transparent')
    const traced = finalizeTracedWebpackCssAsset(source, { isMainChunk: true }, {
      annotateCss: css => css,
      compilerOptions: context,
      isWebGeneratorTarget: false,
    })
    expect(traced).toContain('-webkit-font-smoothing:antialiased')
    expect(traced).toContain('-webkit-tap-highlight-color:transparent')
  })

  it('preserves handwritten WebKit declarations without an allowlist', () => {
    const context = createCompilerContext({
      cssOptions: { cssPreflight: false },
    })
    const finalized = finalizeMiniProgramUserCssAssetSource(source, context, false, { cssPreflight: false })
    expect(finalized).toContain('-webkit-tap-highlight-color:transparent')
    expect(finalized).toContain('-webkit-appearance:none')
  })

  it('applies authorCssPolicy=compat to author assets', () => {
    const context = createCompilerContext({
      cssOptions: { cssPreflight: false, authorCssPolicy: 'compat' },
    })
    const finalized = finalizeMiniProgramUserCssAssetSource(source, context, false, { cssPreflight: false })
    expect(finalized).not.toContain('-webkit-tap-highlight-color')
    expect(finalized).not.toContain('-webkit-appearance')
  })

  it('skips the generated stylesheet for comments mentioning WebKit', () => {
    const parse = vi.spyOn(postcss, 'parse')
    try {
      const base = '.utility{display:flex}'
      expect(restoreMissingWebkitDeclarations(base, '/* -webkit-appearance */view{color:red}')).toBe(base)
      expect(parse.mock.calls.some(([css]) => css === base)).toBe(false)
    }
    finally {
      parse.mockRestore()
    }
  })

  it('merges repeated author rules once inside each matching condition', () => {
    const author = '@media print{view{-webkit-appearance:none}view{-webkit-appearance:none}text{display:-webkit-box}}'
    const base = 'view{color:red}@media print{view{padding:0}view{color:blue}}'
    const restored = restoreMissingWebkitDeclarations(base, author)
    expect(restored).toBe('view{color:red}@media print{view{padding:0}view{color:blue;-webkit-appearance:none}text{display:-webkit-box}}')
    expect(restoreMissingWebkitDeclarations(restored, author)).toBe(restored)
  })

  it('restores author WebKit declarations inside their original at-rule context', () => {
    const result = restoreMissingWebkitDeclarations(
      '.base{color:red}',
      '@media (min-width:1px){.icon{-webkit-appearance:none}}',
    )
    expect(result).toContain('@media (min-width:1px){.icon{-webkit-appearance:none}}')
  })

  it('keeps authored global declarations while ignoring prefixed classes in the processed bundle', async () => {
    const global = 'view,navigator,text,button,image{-webkit-tap-highlight-color:transparent!important}'
    const generated = '.row{display:inline-flex;gap:4rpx}.row,.dot{opacity:1}.row{opacity:0}'
    const processed = '.row{display:-webkit-inline-flex;display:inline-flex;gap:4rpx}.row,.dot{-webkit-transform:scale(1);opacity:1}.row{opacity:0}'
    const { result } = await finalizeWebpackGeneratedCssResult({
      ConcatSource: class {
        constructor(readonly css: string) {}
      },
      compilerOptions: {
        styleHandler: async (css: string) => ({ css }),
      },
      generated: { css: generated, classSet: new Set(), target: 'weapp' },
      generatorRuntimeSet: new Set(),
      runtimeState: { tailwindRuntime: { majorVersion: 4 } },
      generatorRawSource: processed,
      userRawSource: { css: processed, processed: true },
      sourceCss: global,
      sourceCssProcessed: false,
      cssHandlerOptions: { isMainChunk: true },
      finalizeCssAssetSource: (css: string) => css,
      finalizeTracedCss: (css: string) => css,
      debug: () => {},
    })
    expect(result.css).toContain(global)
    expect(result.css).toContain(generated)
    expect(result.css).not.toContain('-webkit-inline-flex')
    expect(result.css).not.toContain('-webkit-transform')
    expect(result.css.match(/opacity:1/g)).toHaveLength(1)
  })

  it('keeps standard declarations and the original cascade when restoring author properties', () => {
    const result = restoreMissingWebkitDeclarations(
      '.card{display:inline-flex;gap:4rpx}.card,.dot{opacity:1}.card{opacity:0}',
      '.card{-webkit-tap-highlight-color:transparent!important;opacity:1}',
    )
    expect(result).toContain('.card{display:inline-flex;gap:4rpx}')
    expect(result).toContain('.card,.dot{opacity:1}.card{opacity:0;-webkit-tap-highlight-color:transparent!important}')
  })

  it('does not move an escaped selector out of its media query', () => {
    const result = restoreMissingWebkitDeclarations(
      '.w-_b100px_B{display:flex}',
      '@media screen{.w-\\[100px\\]{-webkit-tap-highlight-color:transparent;display:flex}}',
    )
    expect(result).toBe('.w-_b100px_B{display:flex}@media screen{.w-\\[100px\\]{-webkit-tap-highlight-color:transparent}}')
  })

  it.each([undefined, 'component.vue?vue&type=style&scoped=abc'])('passes preservation through generator finalization (%s)', (from) => {
    const finalized = finalizeMiniProgramGeneratorCss(source, 'weapp', 4, false, {
      styleOptions: {
        cssOptions: { preserveWebkitProperties: ['-webkit-tap-highlight-color'] },
        postcssOptions: { options: { from } },
      },
    })
    expect(finalized).toContain('-webkit-font-smoothing:antialiased')
    expect(finalized).toContain('-webkit-tap-highlight-color:transparent')
    expect(finalized).not.toContain('-webkit-appearance')
  })

  it('keeps generator finalization on the generated CSS cleanup path', () => {
    const finalized = finalizeMiniProgramGeneratorCss(
      '.flex{display:-webkit-flex;display:flex}',
      'weapp',
      4,
      false,
      { styleOptions: { isMainChunk: true, majorVersion: 4 } },
    )

    expect(finalized).toContain('.flex{display:flex}')
    expect(finalized).not.toContain('display:-webkit-flex')
  })
})
