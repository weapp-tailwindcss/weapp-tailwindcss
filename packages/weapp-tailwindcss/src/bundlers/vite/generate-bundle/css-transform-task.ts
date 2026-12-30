import type { TailwindV4GenerationCoreInput } from '@/context/generation'
import type { TailwindV4GenerationCoreResult } from '@/generation/service'
import { analyzeTailwindCssDirectives, parseScssSource, stripDeferredCssSourceMarkers, withAuthorWebkitDeclarations } from '@weapp-tailwindcss/postcss/transform'
import { generateTailwindV4Css } from '@/context/generation'
import { hasTailwindRootImportDirectives } from '../../../generation/directives'
import { isPureLocalCssImportWrapper } from '../../../generation/local-imports'
import { hasBundlerGeneratedCssMarker, stripBundlerGeneratedCssMarkers } from '../../shared/generated-css-marker'
import { normalizeCssSourceForCompare } from '../css-output'
import { hasTailwindGenerationSource } from './sfc-style-source'
import { replaceWebCssModule } from './web-css-module'

export type ViteCssTransformTaskKind = 'tailwind' | 'compiled' | 'web' | 'import-shell' | 'style'

export interface ViteCssTransformTaskResult {
  classSet?: Set<string> | undefined
  css: string
  dependencies: string[]
  diffSource?: string | undefined
  generatorTarget?: TailwindV4GenerationCoreResult['target'] | undefined
  kind: ViteCssTransformTaskKind
  shouldRecordCssAsset: boolean
}

export interface ExecuteViteCssTransformTaskOptions {
  annotateCss: (css: string) => string
  assetSourceFile?: string | undefined
  cssUserHandlerOptions: TailwindV4GenerationCoreInput['cssUserHandlerOptions']
  debug: TailwindV4GenerationCoreInput['debug']
  file: string
  generateCss?: typeof generateTailwindV4Css | undefined
  generatorPlatform?: string | undefined
  generatorCssHandlerOptions: TailwindV4GenerationCoreInput['cssHandlerOptions']
  generatorRawSource: string
  generatorSourceFile: string
  generatorUserLayerRawSource?: string | undefined
  getSourceCandidatesForEntries: TailwindV4GenerationCoreInput['getSourceCandidatesForEntries']
  hasCompiledGeneratorSource?: boolean | undefined
  isWebGeneratorTarget: boolean
  normalizeGeneratorUserRawSource: (
    source: string,
    sourceFile: string,
    fallbackFile?: string | undefined,
  ) => string
  normalizeMiniProgramGeneratorRawSource: (source: string, outputFile: string) => string
  opts: TailwindV4GenerationCoreInput['opts']
  outputFile: string
  previousCss?: string | undefined
  rawSource: string
  removeRootCoveredCssFromScopedAsset: (css: string) => string
  runtime: Set<string>
  runtimeState: TailwindV4GenerationCoreInput['runtimeState']
  styleHandlerOptions: TailwindV4GenerationCoreInput['cssHandlerOptions']
  styleHandler: TailwindV4GenerationCoreInput['styleHandler']
  transformWebTargetCss: (css: string) => string
  usesConfiguredTailwindV4FallbackSource: boolean
  vitePipelineCssAsset: boolean
}

const authorCssHandlerOptionsCache = new WeakMap<object, TailwindV4GenerationCoreInput['cssHandlerOptions']>()

function resolveAuthorCssHandlerOptions(
  options: TailwindV4GenerationCoreInput['cssHandlerOptions'],
) {
  const cached = authorCssHandlerOptionsCache.get(options)
  if (cached) {
    return cached
  }
  const resolved = {
    ...options,
    cssOrigin: 'author' as const,
  }
  authorCssHandlerOptionsCache.set(options, resolved)
  return resolved
}

function resolveBundleUserRawSource(options: ExecuteViteCssTransformTaskOptions) {
  return options.vitePipelineCssAsset
    && !hasBundlerGeneratedCssMarker(options.rawSource)
    && normalizeCssSourceForCompare(options.rawSource)
    !== normalizeCssSourceForCompare(options.generatorRawSource)
    ? options.normalizeMiniProgramGeneratorRawSource(
        options.normalizeGeneratorUserRawSource(
          options.rawSource,
          options.generatorSourceFile,
          options.assetSourceFile,
        ),
        options.outputFile,
      )
    : undefined
}

function hasOnlyLocalApplyGeneration(source: string) {
  try {
    const root = parseScssSource(source)
    const analysis = analyzeTailwindCssDirectives(root, { importFallback: true })
    if (!analysis.hasTailwindApplyDirective || analysis.hasTailwindRootDirectives) {
      return false
    }
    let hasImports = false
    // reference 不输出依赖样式；普通导入可能间接包含随候选变化的根入口。
    root.walkAtRules(/^(?:import|use|forward)$/i, () => {
      hasImports = true
    })
    return !hasImports
  }
  catch {
    return false
  }
}

export async function executeViteCssTransformTask(
  options: ExecuteViteCssTransformTaskOptions,
): Promise<ViteCssTransformTaskResult> {
  await options.runtimeState.readyPromise
  // 本轮模块已完成 apply 和框架编译，只适配实际资产，避免拼接 SFC 源码重生成丢失样式块边界。
  if (!options.isWebGeneratorTarget
    && options.hasCompiledGeneratorSource
    && hasOnlyLocalApplyGeneration(options.generatorRawSource)
    && !hasTailwindGenerationSource(options.rawSource)) {
    const styleOptions = options.styleHandlerOptions
    const cssOptions = withAuthorWebkitDeclarations(styleOptions.cssOptions, [options.generatorRawSource])
    const { css } = await options.styleHandler(
      stripBundlerGeneratedCssMarkers(options.rawSource),
      cssOptions === styleOptions.cssOptions ? styleOptions : { ...styleOptions, cssOptions },
    )
    return {
      css: stripDeferredCssSourceMarkers(options.removeRootCoveredCssFromScopedAsset(options.annotateCss(css))),
      dependencies: [],
      diffSource: options.rawSource,
      kind: 'compiled',
      shouldRecordCssAsset: true,
    }
  }
  const previousGeneratorCss = options.previousCss && !options.isWebGeneratorTarget
    ? options.normalizeMiniProgramGeneratorRawSource(options.previousCss, options.outputFile)
    : options.previousCss
  const shouldGenerateCssWithCore = (hasTailwindGenerationSource(options.generatorRawSource)
    && (!options.isWebGeneratorTarget
      || !hasBundlerGeneratedCssMarker(options.rawSource)
      || hasTailwindRootImportDirectives(options.generatorRawSource, { importFallback: true })))
    || (!options.isWebGeneratorTarget && hasBundlerGeneratedCssMarker(options.rawSource))

  if (shouldGenerateCssWithCore) {
    const bundleUserRawSource = resolveBundleUserRawSource(options)
    const generatorUserRawSource = [options.generatorUserLayerRawSource, options.isWebGeneratorTarget ? bundleUserRawSource : undefined]
      .filter(source => typeof source === 'string' && source.trim().length > 0)
      .join('\n')
    const generated = await (options.generateCss ?? generateTailwindV4Css)({
      cssHandlerOptions: options.generatorCssHandlerOptions,
      cssStage: 'framework-processed',
      deferWebCssPropertyFallback: true,
      cssUserHandlerOptions: options.cssUserHandlerOptions,
      debug: options.debug,
      file: options.generatorSourceFile,
      frameworkProcessedUserCss: options.isWebGeneratorTarget ? undefined : bundleUserRawSource,
      generatorPlatform: options.generatorPlatform,
      getSourceCandidatesForEntries: options.getSourceCandidatesForEntries,
      opts: options.opts,
      outputFile: options.outputFile,
      previousCss: previousGeneratorCss,
      rawSource: options.generatorRawSource,
      restoreLocalCssImports: options.usesConfiguredTailwindV4FallbackSource ? false : undefined,
      runtime: options.runtime,
      runtimeState: options.runtimeState,
      sourceCandidates: options.runtime,
      styleHandler: options.styleHandler,
      userRawSource: generatorUserRawSource || undefined,
    })
    if (generated) {
      const css = options.removeRootCoveredCssFromScopedAsset(
        options.annotateCss(options.transformWebTargetCss(
          options.isWebGeneratorTarget
            ? replaceWebCssModule(options.rawSource, options.generatorSourceFile, generated.css) ?? generated.css
            : generated.css,
        )),
      )
      return {
        classSet: generated.classSet,
        css: stripDeferredCssSourceMarkers(css),
        dependencies: generated.dependencies,
        diffSource: options.generatorRawSource,
        generatorTarget: generated.target,
        kind: 'tailwind',
        shouldRecordCssAsset: true,
      }
    }
  }

  if (options.isWebGeneratorTarget) {
    return {
      css: options.annotateCss(options.transformWebTargetCss(options.rawSource)),
      dependencies: [],
      kind: 'web',
      shouldRecordCssAsset: false,
    }
  }

  if (isPureLocalCssImportWrapper(options.generatorRawSource)) {
    return {
      css: options.annotateCss(options.generatorRawSource),
      dependencies: [],
      kind: 'import-shell',
      shouldRecordCssAsset: true,
    }
  }

  const { css } = await options.styleHandler(
    options.generatorRawSource,
    resolveAuthorCssHandlerOptions(options.styleHandlerOptions),
  )
  return {
    css: options.annotateCss(css),
    dependencies: [],
    diffSource: options.generatorRawSource,
    kind: 'style',
    shouldRecordCssAsset: false,
  }
}
