import type { InternalUserDefinedOptions } from '@/types'
import path from 'node:path'
import { hasCssLocationDependencies } from '@weapp-tailwindcss/postcss/transform'
import {
  hasTailwindSourceDirectives,
} from '@/generation/directives'
import {
  hasTailwindGeneratedCssMarkers,
} from '@/generation/markers'
import { resolveContextGeneratorConfiguration } from '@/generator/context-options'
import { normalizeOutputPathKey } from '../../shared/module-graph'

export function createCssTransformShareScope(file: string, rawSource: string) {
  if (hasCssLocationDependencies(rawSource)) {
    return `dir:${normalizeOutputPathKey(path.dirname(file))}`
  }
  return 'global'
}

export function createCssTransformShareScopeKey(
  opts: InternalUserDefinedOptions,
  file: string,
  rawSource: string,
) {
  if (opts.mainCssChunkMatcher(file, opts.appType)) {
    return `main:${normalizeOutputPathKey(file)}`
  }
  const generatorOptions = resolveContextGeneratorConfiguration(opts).options
  const directiveOptions = { importFallback: generatorOptions.importFallback }
  const hasTailwindGenerationSource = hasTailwindSourceDirectives(rawSource, { ...directiveOptions, ignoreLayer: true })
  if (hasTailwindGeneratedCssMarkers(rawSource) || hasTailwindGenerationSource) {
    return `source:${normalizeOutputPathKey(file)}`
  }
  // CSS cascade layer 本身不代表 Tailwind 生成来源，但其顺序属于单个资产。
  if (hasTailwindSourceDirectives(rawSource, directiveOptions)) {
    return `layer:${normalizeOutputPathKey(file)}`
  }
  return createCssTransformShareScope(file, rawSource)
}

export function createCssRuntimeSignature(runtimeSignature: string, generatorCandidateSignature: string) {
  return `${runtimeSignature}:${generatorCandidateSignature}`
}
