import type { OutputAsset, OutputChunk } from 'rollup'
import type { GenerateBundleContext } from './types'
import type { IStyleHandlerOptions } from '@/types'
import {
  hasMiniProgramCssSpecificityPlaceholders,
  stripMiniProgramCssSpecificityPlaceholders,
} from '@/bundlers/shared/css-cleanup'
import { finalizeMiniProgramCssStructure } from '@/bundlers/shared/final-css-cleanup'
import { AssetEmissionPlan } from '@/compiler'
import { applyViteAssetEmissionPlan } from './asset-emission-plan'

function readAssetSource(output: OutputAsset) {
  return typeof output.source === 'string'
    ? output.source
    : output.source.toString()
}

function shouldFinalizeMiniProgramCssAsset(source: string) {
  return source.includes(':hover')
    || source.includes('does-not-exist')
    || hasMiniProgramCssSpecificityPlaceholders(source)
}

export function finalizeMiniProgramCssAssetStructures(
  bundle: Record<string, OutputAsset | OutputChunk>,
  options: {
    cssMatcher: GenerateBundleContext['opts']['cssMatcher']
    files?: ReadonlySet<string> | undefined
    isWebGeneratorTarget: boolean
    onUpdate: GenerateBundleContext['opts']['onUpdate']
    recordCssAssetResult: GenerateBundleContext['recordCssAssetResult']
    debug?: GenerateBundleContext['debug']
  },
) {
  if (options.isWebGeneratorTarget) {
    return 0
  }

  const plan = new AssetEmissionPlan()
  const writeTargets = new Map<string, OutputAsset>()
  let updated = 0
  for (const [bundleFile, output] of Object.entries(bundle)) {
    if (output.type !== 'asset') {
      continue
    }
    const file = output.fileName || bundleFile
    if (!options.cssMatcher(file) || (options.files && !options.files.has(file))) {
      continue
    }
    const rawSource = readAssetSource(output)
    const outputCss = finalizeMiniProgramCssStructure(rawSource)
    if (outputCss === rawSource) {
      continue
    }
    plan.write(file, outputCss)
    writeTargets.set(file, output)
    options.recordCssAssetResult?.(file, outputCss)
    options.onUpdate(file, rawSource, outputCss)
    options.debug?.('remove final empty mini-program css at-rules: %s bytes=%d', file, outputCss.length)
    updated++
  }
  applyViteAssetEmissionPlan(plan, {
    bundle,
    writeTargets,
  })
  return updated
}

export async function finalizeMiniProgramCssAssets(
  bundle: Record<string, OutputAsset | OutputChunk>,
  options: {
    cssMatcher: GenerateBundleContext['opts']['cssMatcher']
    getCssHandlerOptions: (file: string) => IStyleHandlerOptions
    isWebGeneratorTarget: boolean
    lastCssResultByFile?: Map<string, string> | undefined
    onUpdate: GenerateBundleContext['opts']['onUpdate']
    recordCssAssetResult: GenerateBundleContext['recordCssAssetResult']
    styleHandler: GenerateBundleContext['opts']['styleHandler']
    debug?: GenerateBundleContext['debug']
  },
) {
  if (options.isWebGeneratorTarget) {
    return 0
  }

  const plan = new AssetEmissionPlan()
  const writeTargets = new Map<string, OutputAsset>()
  let updated = 0
  for (const [bundleFile, output] of Object.entries(bundle)) {
    if (output.type !== 'asset') {
      continue
    }
    const file = output.fileName || bundleFile
    if (!options.cssMatcher(file)) {
      continue
    }

    const rawSource = readAssetSource(output)
    if (rawSource.trim().length === 0) {
      continue
    }
    if (options.lastCssResultByFile?.has(file)) {
      const structurallyCleanSource = finalizeMiniProgramCssStructure(rawSource)
      const outputCss = stripMiniProgramCssSpecificityPlaceholders(structurallyCleanSource)
      if (outputCss !== rawSource) {
        plan.write(file, outputCss)
        writeTargets.set(file, output)
        options.recordCssAssetResult?.(file, outputCss)
        options.onUpdate(file, rawSource, outputCss)
        options.debug?.('strip mini-program css specificity placeholders: %s bytes=%d', file, outputCss.length)
        updated++
      }
      continue
    }
    if (!shouldFinalizeMiniProgramCssAsset(rawSource)) {
      const structurallyCleanSource = finalizeMiniProgramCssStructure(rawSource)
      if (structurallyCleanSource !== rawSource) {
        plan.write(file, structurallyCleanSource)
        writeTargets.set(file, output)
        options.recordCssAssetResult?.(file, structurallyCleanSource)
        options.onUpdate(file, rawSource, structurallyCleanSource)
        options.debug?.('remove empty mini-program css at-rules: %s bytes=%d', file, structurallyCleanSource.length)
        updated++
      }
      continue
    }

    const cssHandlerOptions = options.getCssHandlerOptions(file)
    const { css } = await options.styleHandler(rawSource, {
      ...cssHandlerOptions,
      cssOrigin: 'author',
      autoprefixer: false,
      cssOptions: {
        ...(cssHandlerOptions.cssOptions ?? {}),
        autoprefixer: false,
        cssPresetEnv: {},
      },
      cssPresetEnv: {},
    })
    const structurallyCleanCss = finalizeMiniProgramCssStructure(css)
    const outputCss = stripMiniProgramCssSpecificityPlaceholders(structurallyCleanCss)
    if (outputCss === rawSource) {
      continue
    }

    plan.write(file, outputCss)
    writeTargets.set(file, output)
    options.recordCssAssetResult?.(file, outputCss)
    options.onUpdate(file, rawSource, outputCss)
    options.debug?.('finalize mini-program css asset: %s bytes=%d', file, outputCss.length)
    updated++
  }
  applyViteAssetEmissionPlan(plan, {
    bundle,
    writeTargets,
  })
  return updated
}
