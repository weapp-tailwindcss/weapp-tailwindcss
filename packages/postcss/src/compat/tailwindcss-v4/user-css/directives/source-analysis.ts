import type { TailwindCssDirectiveAnalysis, TailwindCssDirectiveAnalysisOptions, TailwindCssDirectiveFacts } from '../../../../generator-plugin/directives'
import { collectTailwindCssDirectiveFacts, resolveTailwindCssDirectiveAnalysis } from '../../../../generator-plugin/directives'
import { postcss } from '../../../../postcss-runtime'

const emptyAnalysis: TailwindCssDirectiveAnalysis = {
  hasLocalCssImport: false,
  hasTailwindApplyDirective: false,
  hasTailwindNonRootGenerationDirectives: false,
  hasTailwindRootDirectives: false,
  hasTailwindRootImportDirectives: false,
  hasTailwindSourceDirectives: false,
}
interface CachedSourceAnalysis {
  facts: TailwindCssDirectiveFacts
  results: Map<string, TailwindCssDirectiveAnalysis>
}

const cache = new Map<string, CachedSourceAnalysis>()
const maxCharacters = 2_000_000
let characters = 0

/** 仅缓存源码、布尔事实与策略结果，不延长 AST 与来源对象的寿命。 */
export function analyzeCssSourceDirectives(source: string, options: TailwindCssDirectiveAnalysisOptions) {
  if (!source.includes('@')) {
    return emptyAnalysis
  }
  let cached = cache.get(source)
  if (cached) {
    cache.delete(source)
    cache.set(source, cached)
  }
  else {
    cached = {
      facts: collectTailwindCssDirectiveFacts(postcss.parse(source)),
      results: new Map(),
    }
    if (source.length <= maxCharacters) {
      while (cache.size >= 64 || characters + source.length > maxCharacters) {
        const oldest = cache.keys().next().value!
        cache.delete(oldest)
        characters -= oldest.length
      }
      cache.set(source, cached)
      characters += source.length
    }
  }
  const key = `${options.importFallback ? 1 : 0}${options.ignoreLayer ? 1 : 0}`
  let analysis = cached.results.get(key)
  if (!analysis) {
    analysis = resolveTailwindCssDirectiveAnalysis(cached.facts, options)
    cached.results.set(key, analysis)
  }
  return analysis
}
