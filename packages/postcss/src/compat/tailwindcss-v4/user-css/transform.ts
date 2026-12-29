import type { IStyleHandlerOptions } from '../../../types'
import type { GeneratedThemeDeclarationResolver } from './generated-cleanup'
import { filterExistingCssRules } from '../../../vite-css-rules'
import { resolveCssCompatibilityOrigin } from '../../author-css-policy'
import { resolveColorMixOptions } from '../../color-mix-options'
import { removeUnsupportedMiniProgramAtRules } from '../../mini-program-css'
import { normalizeMiniProgramColorMix } from '../../mini-program-css/modern-colors'
import { removeLocalUtilityMarkers } from '../../uni-app-x/local-utility-order'
import { transformTailwindV4GeneratedCss } from '../generated-output'
import { removeTailwindApplyAtRules } from './at-rules'
import { removeTailwindSourceDirectives } from './directives'
import { removeTailwindV4GeneratedUserCssArtifacts } from './generated-cleanup'
import { stripTailwindBanners } from './markers'
import { collectBareSelectorUserCss, isCommentOnlyCss, prepareProcessedMiniProgramUserCss, removeTailwindV4GeneratorAtRules, stripTailwindSourceMediaFragments, stripUnmatchedTailwindSourceMediaCloseFragments, unwrapMiniProgramCascadeLayers } from './source-fragments'

export async function transformGeneratorUserCss(
  source: string,
  options: {
    compileAuthorCssFunctions?: ((css: string) => Promise<string>) | undefined
    cssOrigin?: IStyleHandlerOptions['cssOrigin']
    generatorTarget: string
    generatorStyleOptions: Partial<IStyleHandlerOptions> & {
      webRpxCompatibility?: boolean | undefined
      deferWebRpxConversion?: boolean | undefined
    }
    cssUserHandlerOptions?: IStyleHandlerOptions | undefined
    styleHandler: (css: string, options: IStyleHandlerOptions) => Promise<{ css: string }>
    importFallback: boolean
    generatedSource?: string | GeneratedThemeDeclarationResolver | undefined
    processed?: boolean | undefined
  },
) {
  if (source.trim().length === 0) {
    return ''
  }
  const userStyleOptions = options.cssUserHandlerOptions ?? {}
  const mergedStyleOptions = {
    ...options.generatorStyleOptions,
    ...userStyleOptions,
    cssOptions: {
      ...options.generatorStyleOptions.cssOptions,
      ...userStyleOptions.cssOptions,
      colorMixDynamicAlpha: userStyleOptions.cssOptions?.colorMixDynamicAlpha
        ?? options.generatorStyleOptions.cssOptions?.colorMixDynamicAlpha,
    },
  }
  const styleOptions = {
    ...mergedStyleOptions,
    cssOrigin: options.cssOrigin ?? 'author' as const,
    cssOptions: { ...mergedStyleOptions.cssOptions, ...resolveColorMixOptions(mergedStyleOptions) },
  }
  if (options.processed) {
    const compiledSource = await options.compileAuthorCssFunctions?.(source) ?? source
    const cleanedSource = options.generatorTarget === 'weapp'
      ? removeTailwindV4GeneratedUserCssArtifacts(
          prepareProcessedMiniProgramUserCss(compiledSource, styleOptions),
          options.generatedSource,
        )
      : compiledSource
    return removeLocalUtilityMarkers(
      stripUnmatchedTailwindSourceMediaCloseFragments(
        stripTailwindSourceMediaFragments(
          removeTailwindV4GeneratorAtRules(cleanedSource),
        ),
      ),
    )
  }
  const repairedSource = stripUnmatchedTailwindSourceMediaCloseFragments(
    stripTailwindSourceMediaFragments(source),
  )
  const cleanedSource = removeLocalUtilityMarkers(
    removeTailwindSourceDirectives(
      removeTailwindV4GeneratorAtRules(repairedSource),
      {
        importFallback: options.importFallback,
      },
    ),
  )
  if (cleanedSource.trim().length === 0) {
    return ''
  }
  const authorFunctionsSource = removeTailwindApplyAtRules(cleanedSource)
  const compiledSource = await options.compileAuthorCssFunctions?.(authorFunctionsSource) ?? authorFunctionsSource
  const compatibleSource = options.generatorTarget === 'weapp' ? normalizeMiniProgramColorMix(compiledSource, styleOptions.cssOptions) : compiledSource
  const sanitizedSource = removeTailwindSourceDirectives(
    stripUnmatchedTailwindSourceMediaCloseFragments(
      stripTailwindSourceMediaFragments(
        options.generatorTarget === 'weapp'
          ? removeTailwindV4GeneratedUserCssArtifacts(removeUnsupportedMiniProgramAtRules(unwrapMiniProgramCascadeLayers(stripTailwindBanners(compatibleSource))), options.generatedSource)
          : compatibleSource,
      ),
    ),
    {
      importFallback: options.importFallback,
    },
  )
  const userSource = stripUnmatchedTailwindSourceMediaCloseFragments(removeTailwindApplyAtRules(sanitizedSource))
  if (userSource.trim().length === 0) {
    return ''
  }
  if (isCommentOnlyCss(userSource)) {
    return userSource
  }
  if (options.generatorTarget !== 'weapp') {
    return transformTailwindV4GeneratedCss(userSource, 'web', {
      ...options.generatorStyleOptions,
      cssCalc: options.generatorStyleOptions.cssOptions?.cssCalc
        ?? options.generatorStyleOptions.cssCalc
        ?? userStyleOptions.cssOptions?.cssCalc
        ?? userStyleOptions.cssCalc,
      customPropertyValues: options.generatorStyleOptions.customPropertyValues
        ?? userStyleOptions.customPropertyValues,
      customPropertyContextCss: [
        options.generatorStyleOptions.customPropertyContextCss ?? userStyleOptions.customPropertyContextCss,
        typeof options.generatedSource === 'string' ? options.generatedSource : undefined,
      ].filter(Boolean).join('\n'),
    }, options.generatorStyleOptions.webRpxCompatibility === true)
  }
  const { css } = await options.styleHandler(userSource, styleOptions)
  const transformedCss = removeTailwindV4GeneratedUserCssArtifacts(removeUnsupportedMiniProgramAtRules(stripTailwindBanners(css)), options.generatedSource)
  const bareSelectorUserCss = collectBareSelectorUserCss(userSource, transformedCss, {
    includeWebkit: resolveCssCompatibilityOrigin(styleOptions) === 'author',
  })
  const missingBareSelectorUserCss = bareSelectorUserCss.trim().length > 0
    ? filterExistingCssRules(transformedCss, bareSelectorUserCss)
    : ''
  return missingBareSelectorUserCss.trim().length > 0
    ? `${transformedCss}\n${missingBareSelectorUserCss}`
    : transformedCss
}
