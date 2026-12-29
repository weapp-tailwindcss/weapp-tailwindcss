import { postcss } from '../postcss-runtime'
import { removeCssRuleWithSourceTrace } from '../utils/css-source-trace'
import { isCssRuleCoveredByDeclarations, removeEmptyAtRules } from './coverage'
import { collectCssRuleContentKeys, collectCssRuleDeclarationKeyMap, collectNormalizedCssNodes, getCssRuleContentKey, getCssRuleStructuralKey, normalizeCssForContainment } from './structure'

function filterCssRules(input: ReturnType<typeof prepareCssBase> | string, css: string) {
  if (!css.includes('{')) {
    return css
  }
  try {
    const root = postcss.parse(css)
    // 一次性比对小片段时只索引可能命中的规则；复用的 matcher 仍保留完整索引。
    let candidates: Set<string> | undefined
    if (typeof input === 'string' && input.length > css.length) {
      const keys = new Set<string>()
      root.walkRules((rule) => {
        const key = getCssRuleStructuralKey(rule)
        if (key) {
          keys.add(key)
        }
      })
      if (keys.size === 0) {
        return css
      }
      candidates = keys
    }
    const base = typeof input === 'string' ? prepareCssBase(input, candidates) : input
    const baseRuleKeys = base.ruleKeys()
    if (baseRuleKeys.size === 0) {
      return css
    }
    const baseRuleDeclarationKeys = base.declarations()
    let changed = false
    root.walkRules((rule) => {
      const key = getCssRuleContentKey(rule)
      if (
        (key && baseRuleKeys.has(key))
        || isCssRuleCoveredByDeclarations(rule, baseRuleDeclarationKeys)
      ) {
        removeCssRuleWithSourceTrace(rule)
        changed = true
      }
    })
    if (!changed) {
      return css
    }
    removeEmptyAtRules(root)
    return root.toString().trim()
  }
  catch {
    return css
  }
}

function containsCss(base: ReturnType<typeof prepareCssBase>, css: string) {
  if (base.css.includes(css)) {
    return true
  }
  const normalizedBaseCss = base.normalized()
  const normalizedCss = normalizeCssForContainment(css)
  if (normalizedCss.length > 0 && normalizedBaseCss.includes(normalizedCss)) {
    return true
  }
  const normalizedNodes = collectNormalizedCssNodes(css)
  if (normalizedNodes.length > 0 && normalizedNodes.every(node => normalizedBaseCss.includes(node))) {
    return true
  }
  const ruleKeys = collectCssRuleContentKeys(css, normalizedBaseCss)
  return ruleKeys.size > 0
    && [...ruleKeys].every(key => base.ruleKeys().has(key))
}

function prepareCssBase(css: string, candidates?: ReadonlySet<string>) {
  let normalized: string | undefined
  let ruleKeys: Set<string> | undefined
  let declarations: Map<string, Set<string>> | undefined
  let root: postcss.Root | null | undefined
  const parsedRoot = () => {
    if (root === undefined) {
      try {
        root = postcss.parse(css)
      }
      catch {
        root = null
      }
    }
    return root
  }
  return {
    css,
    normalized: () => normalized ??= normalizeCssForContainment(css),
    ruleKeys: () => {
      if (!ruleKeys) {
        const parsed = parsedRoot()
        ruleKeys = parsed ? collectCssRuleContentKeys(parsed, undefined, candidates) : new Set()
        if (declarations) {
          root = null
        }
      }
      return ruleKeys
    },
    declarations: () => {
      if (!declarations) {
        const parsed = parsedRoot()
        declarations = parsed ? collectCssRuleDeclarationKeyMap(parsed, candidates) : new Map()
        // 两个索引就绪后释放 AST，避免 matcher 长期保留整棵语法树。
        if (ruleKeys) {
          root = null
        }
      }
      return declarations
    },
  }
}

/** 对同一份不可变主样式复用比较索引；调用方在主样式更新后创建新的 matcher。 */
export function createCssRuleMatcher(baseCss: string) {
  const base = prepareCssBase(baseCss)
  return {
    contains: (css: string) => containsCss(base, css),
    filter: (css: string) => filterCssRules(base, css),
  }
}

export function filterExistingCssRules(baseCss: string, css: string) {
  return filterCssRules(baseCss, css)
}

export function containsCssAfterMinify(baseCss: string, css: string) {
  return containsCss(prepareCssBase(baseCss), css)
}
