import type { GenerateCssByGeneratorOptions, GenerateCssByGeneratorResult } from './index'
import type { ResolvedGeneratorOptions as NormalizedWeappTailwindcssGeneratorOptions } from '@/compiler/compilation-profile'
import { normalizeFrameworkProcessedUserCss } from '@weapp-tailwindcss/postcss/transform'
import { composeFrameworkProcessedCss } from './framework-css-composition'
import { createCssSourceOrderAppend, finalizeMiniProgramGeneratorCss, resolveGeneratorStyleOptions, splitRawSourceByGeneratedCssOrder } from './generation-helpers'
import { stripTailwindBanners } from './markers'
import { removeTailwindV4GeneratedUserCssArtifacts, splitUserCssLayerBlocks, transformGeneratorUserCss } from './user-css'
import { createGeneratedThemeDeclarationResolver } from './user-css/generated-cleanup'
import { reorderMarkedUserLayerComponentsCss, wrapUserLayerComponentsCss } from './user-layer-order'

export { normalizeFrameworkProcessedUserCss }

export async function restoreFrameworkProcessedUserCss(
  css: string,
  generated: GenerateCssByGeneratorResult,
  source: string,
  options: GenerateCssByGeneratorOptions,
  generatorOptions: NormalizedWeappTailwindcssGeneratorOptions,
) {
  const generatedSource = createGeneratedThemeDeclarationResolver([generated.metadata?.rawCss, css].filter(Boolean).join('\n'))
  const generatorStyleOptions = resolveGeneratorStyleOptions(options.profile, options.cssHandlerOptions, generatorOptions.styleOptions)
  const replayOptions = generated.replayCssOptions
    ? {
        ...options.cssHandlerOptions,
        cssOptions: {
          ...options.cssHandlerOptions.cssOptions,
          ...generated.replayCssOptions,
          ...options.cssUserHandlerOptions.cssOptions,
        },
      }
    : options.cssHandlerOptions
  const userCssOptions = {
    compileAuthorCssFunctions: generated.compileAuthorCssFunctions,
    // 框架已编译的副本包含自动前缀，须与生成产物按同一策略清理后再比较层叠顺序。
    cssOrigin: 'generated' as const,
    generatorTarget: generated.target,
    generatedSource,
    generatorStyleOptions: generated.replayCssOptions
      ? { ...generatorStyleOptions, cssOptions: { ...generatorStyleOptions.cssOptions, ...generated.replayCssOptions } }
      : generatorStyleOptions,
    cssUserHandlerOptions: options.cssUserHandlerOptions,
    styleHandler: options.styleHandler,
    importFallback: generatorOptions.importFallback,
    processed: generated.target === 'web',
  }
  const transform = async (value: string) => {
    const parts = splitUserCssLayerBlocks(value)
    const layer = await transformGeneratorUserCss(parts.layer, userCssOptions)
    const rest = await transformGeneratorUserCss(parts.rest, userCssOptions)
    return removeTailwindV4GeneratedUserCssArtifacts(finalizeMiniProgramGeneratorCss(
      createCssSourceOrderAppend(wrapUserLayerComponentsCss(layer), rest),
      generated.target,
      options.runtimeState.tailwindRuntime.majorVersion,
      options.profile.cssPreflight,
      { injectPreflight: false, preservePreflight: generated.metadata?.preflightMode?.preserve, styleOptions: replayOptions },
    ), generatedSource)
  }
  const userSource = normalizeFrameworkProcessedUserCss(source)
  const ordered = splitRawSourceByGeneratedCssOrder(userSource, generated.metadata?.rawCss ?? '')
    ?? { before: '', after: userSource }
  // 已经过框架转换的 CSS 不再重放框架插件；双方完成小程序适配后再比较和合并。
  const before = await transform(ordered.before)
  const after = await transform(ordered.after)
  return stripTailwindBanners(reorderMarkedUserLayerComponentsCss(composeFrameworkProcessedCss(before, css, after)))
}
