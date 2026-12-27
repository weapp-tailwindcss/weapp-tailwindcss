import { filterExistingCssRules, normalizeCompatSelectors, postcss } from '@weapp-tailwindcss/postcss/transform'
import { collectWebpackBareSelectorUserCss, createWebpackGeneratorUserCssSourceAppend, removeWebpackTailwindGeneratedAssetCss } from './pipeline-helpers'

const authorCssHandlerOptionsCache = new WeakMap<object, object>()

/** 复用同一 CSS 资产的作者样式处理配置，避免重复构建覆盖对象。 */
function getAuthorCssHandlerOptions(options: Record<string, unknown>) {
  const cached = authorCssHandlerOptionsCache.get(options)
  if (cached) {
    return cached
  }
  const created = { ...options, cssOrigin: 'author' as const }
  authorCssHandlerOptionsCache.set(options, created)
  return created
}

/** 恢复作者 CSS 在生成资产清理阶段丢失的 WebKit 声明，并保持条件规则上下文。 */
export function restoreMissingWebkitDeclarations(baseCss: string, authorCss: string) {
  if (!/-webkit-/i.test(authorCss)) {
    return baseCss
  }
  try {
    const baseRoot = postcss.parse(baseCss)
    const authorRoot = postcss.parse(authorCss)
    const contextPath = (rule: postcss.Rule) => {
      const context: Array<{ name: string, params: string }> = []
      let parent = rule.parent
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule') {
          context.unshift({ name: parent.name, params: parent.params })
        }
        parent = parent.parent
      }
      return context
    }
    const ruleKey = (rule: postcss.Rule) => {
      const context: string[] = []
      let parent = rule.parent
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule') {
          context.unshift(`@${parent.name} ${parent.params}`)
        }
        parent = parent.parent
      }
      return `${context.join('|')}|${rule.selector}`
    }
    const baseRules = new Map<string, postcss.Rule>()
    baseRoot.walkRules(rule => baseRules.set(ruleKey(rule), rule))
    authorRoot.walkRules((rule) => {
      const declarations = rule.nodes?.filter((node): node is postcss.Declaration =>
        node.type === 'decl' && /-webkit-/i.test(`${node.prop}:${node.value}`),
      ) ?? []
      if (declarations.length === 0) {
        return
      }
      const target = baseRules.get(ruleKey(rule))
      if (!target) {
        let container: postcss.Container = baseRoot
        for (const context of contextPath(rule)) {
          let nested = container.nodes?.find((node): node is postcss.AtRule =>
            node.type === 'atrule' && node.name === context.name && node.params === context.params,
          )
          if (!nested) {
            nested = postcss.atRule({ name: context.name, params: context.params })
            container.append(nested)
          }
          container = nested
        }
        const clone = rule.clone({ nodes: declarations.map(decl => decl.clone()) })
        container.append(clone)
        baseRules.set(ruleKey(clone), clone)
        return
      }
      for (const declaration of declarations) {
        const exists = target.nodes?.some(node =>
          node.type === 'decl'
          && node.prop === declaration.prop
          && node.value === declaration.value
          && node.important === declaration.important,
        )
        if (!exists) {
          target.append(declaration.clone())
        }
      }
    })
    return baseRoot.toString()
  }
  catch {
    return baseCss
  }
}

/** 从框架已处理的资产中移除生成规则，保留同一规则里的作者 WebKit 声明。 */
export function removeGeneratedCssDeclarationsPreservingAuthorWebkit(sourceCss: string, generatedCss: string) {
  if (!/-webkit-/i.test(sourceCss)) {
    return sourceCss
  }
  try {
    const generatedRoot = postcss.parse(generatedCss)
    const generatedDeclarations = new Map<string, Map<string, Set<string>>>()
    const getContextKey = (rule: postcss.Rule) => {
      const context: string[] = []
      let parent = rule.parent
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule') {
          context.unshift(`@${parent.name} ${parent.params}`)
        }
        parent = parent.parent
      }
      return context.join('|')
    }
    const getRuleKeys = (rule: postcss.Rule) => {
      const context = getContextKey(rule)
      return (rule.selectors ?? [rule.selector]).flatMap(selector =>
        normalizeCompatSelectors(selector).map(normalized => `${context}|${normalized}`),
      )
    }
    generatedRoot.walkRules((rule) => {
      for (const selector of getRuleKeys(rule)) {
        const declarations = generatedDeclarations.get(selector) ?? new Map<string, Set<string>>()
        for (const node of rule.nodes ?? []) {
          if (node.type !== 'decl') {
            continue
          }
          const values = declarations.get(node.prop) ?? new Set<string>()
          values.add(node.value)
          declarations.set(node.prop, values)
        }
        generatedDeclarations.set(selector, declarations)
      }
    })
    if (generatedDeclarations.size === 0) {
      return sourceCss
    }
    const root = postcss.parse(sourceCss)
    root.walkRules((rule) => {
      const selectors = getRuleKeys(rule).filter(selector => generatedDeclarations.has(selector))
      if (selectors.length === 0) {
        return
      }
      const covered = selectors
        .map(selector => generatedDeclarations.get(selector))
        .filter((value): value is Map<string, Set<string>> => value !== undefined)
      if (covered.length === 0) {
        return
      }
      rule.walkDecls((decl) => {
        const isWebkit = decl.prop.toLowerCase().startsWith('-webkit-') || decl.value.toLowerCase().includes('-webkit-')
        const baseProp = decl.prop.toLowerCase().startsWith('-webkit-') ? decl.prop.slice(8) : decl.prop
        const isCovered = covered.some(declarations =>
          declarations.get(decl.prop)?.has(decl.value)
          || (isWebkit && declarations.get(baseProp)?.has(decl.value.replace(/-webkit-/gi, ''))),
        )
        if (isCovered) {
          decl.remove()
        }
      })
      if (!rule.nodes?.length) {
        rule.remove()
      }
    })
    root.walkAtRules((atRule) => {
      if (atRule.nodes && atRule.nodes.length === 0) {
        atRule.remove()
      }
    })
    return root.toString()
  }
  catch {
    return sourceCss
  }
}

export async function finalizeWebpackGeneratedCssResult(context: any) {
  const { ConcatSource, compilerOptions, cssHandlerOptions, currentRawSource, debug, file, finalizeCssAssetSource, finalizeTracedCss, generated, generatorRawSource, generatorRuntimeSet, isWebGeneratorTarget, runtimeState, shouldPreserveExistingPreflight, sourceCss, sourceCssProcessed, userRawSource } = context
  const authorCssHandlerOptions = getAuthorCssHandlerOptions(cssHandlerOptions)
  const finalizedGeneratedCss = generated
    ? finalizeCssAssetSource(
        isWebGeneratorTarget && currentRawSource.includes('tailwindcss v4.')
          ? createWebpackGeneratorUserCssSourceAppend(
            { css: generated.css, processed: true },
            {
              css: removeWebpackTailwindGeneratedAssetCss(currentRawSource),
              processed: true,
            },
          )?.css ?? generated.css
          : generated.css,
        {
          cssPreflight: cssHandlerOptions.isMainChunk,
          generatedCss: true,
          preserveExistingPreflight: shouldPreserveExistingPreflight,
        },
      )
    : isWebGeneratorTarget
      ? finalizeCssAssetSource(generatorRawSource, { generatedCss: false })
      : finalizeCssAssetSource(
          (await compilerOptions.styleHandler(generatorRawSource, authorCssHandlerOptions)).css,
          { generatedCss: false },
        )
  const sourceBareUserCss = isWebGeneratorTarget
    ? undefined
    : createWebpackGeneratorUserCssSourceAppend(
        ...[
          userRawSource,
          sourceCss === undefined
            ? undefined
            : {
                css: sourceCss,
                processed: sourceCssProcessed,
              },
          {
            css: generatorRawSource,
            processed: false,
          },
        ].map((source) => {
          if (source === undefined) {
            return undefined
          }
          return {
            css: collectWebpackBareSelectorUserCss(source.css),
            processed: source.processed,
          }
        }),
      )
  const handledSourceBareUserCss = sourceBareUserCss === undefined
    ? ''
    : sourceBareUserCss.processed
      ? sourceBareUserCss.css
      : (await compilerOptions.styleHandler(sourceBareUserCss.css, authorCssHandlerOptions)).css
  const finalizedSourceBareUserCss = handledSourceBareUserCss.trim().length === 0
    ? ''
    : finalizeCssAssetSource(handledSourceBareUserCss, {
        cssPreflight: false,
        generatedCss: false,
      })
  const missingSourceBareUserCss = finalizedSourceBareUserCss.trim().length === 0
    ? ''
    : filterExistingCssRules(finalizedGeneratedCss, finalizedSourceBareUserCss)
  const composedCss = missingSourceBareUserCss.trim().length === 0
    ? finalizedGeneratedCss
    : createWebpackGeneratorUserCssSourceAppend(
      {
        css: finalizedGeneratedCss,
        processed: true,
      },
      {
        css: missingSourceBareUserCss,
        processed: true,
      },
    )!.css
  const css = finalizeTracedCss(
    restoreMissingWebkitDeclarations(composedCss, finalizedSourceBareUserCss),
    cssHandlerOptions,
    { finalized: true },
  )
  const source = new ConcatSource(css)

  if (generated) {
    for (const className of generated.classSet) {
      generatorRuntimeSet.add(className)
    }
    debug('css handle via tailwind v%s engine(%s): %s', runtimeState.tailwindRuntime.majorVersion, generated.target, file)
  }
  else {
    debug('css handle: %s', file)
  }

  return {
    result: source,
  }
}
