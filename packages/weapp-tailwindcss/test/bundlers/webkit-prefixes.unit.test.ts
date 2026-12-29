import { describe, expect, it } from 'vitest'
import { finalizeTracedWebpackCssAsset, finalizeWebpackCssAssetOutputSource, finalizeWebpackCssAssetSource } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/pipeline-helpers/finalize'
import { removeGeneratedCssDeclarationsPreservingAuthorWebkit, restoreMissingWebkitDeclarations } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/generated-css-result'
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

  it('restores author WebKit declarations inside their original at-rule context', () => {
    const result = restoreMissingWebkitDeclarations(
      '.base{color:red}',
      '@media (min-width:1px){.icon{-webkit-appearance:none}}',
    )
    expect(result).toContain('@media (min-width:1px){.icon{-webkit-appearance:none}}')
  })

  it('removes framework generated WebKit fallback while keeping author declarations', () => {
    const result = removeGeneratedCssDeclarationsPreservingAuthorWebkit(
      '.flex{display:-webkit-flex;display:flex}.icon{-webkit-tap-highlight-color:transparent;display:flex}',
      '.flex{display:flex}.icon{display:flex}',
    )
    expect(result).toBe('.icon{-webkit-tap-highlight-color:transparent}')
  })

  it('matches escaped selectors and keeps declarations from another at-rule context', () => {
    const result = removeGeneratedCssDeclarationsPreservingAuthorWebkit(
      '@media screen{.w-\\[100px\\]{-webkit-tap-highlight-color:transparent;display:flex}}.w-\\[100px\\]{display:-webkit-flex;display:flex}',
      '.w-_b100px_B{display:flex}',
    )
    expect(result).toBe('@media screen{.w-\\[100px\\]{-webkit-tap-highlight-color:transparent;display:flex}}')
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
