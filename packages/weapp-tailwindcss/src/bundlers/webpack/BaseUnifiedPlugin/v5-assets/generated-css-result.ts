import { filterExistingCssRules, postcss } from '@weapp-tailwindcss/postcss/transform'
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
    const selectors = new Set<string>()
    const pending: Array<{ rule: postcss.Rule, declarations: postcss.Declaration[] }> = []
    authorRoot.walkRules((rule) => {
      const declarations = rule.nodes?.filter((node): node is postcss.Declaration =>
        node.type === 'decl' && /-webkit-/i.test(`${node.prop}:${node.value}`),
      ) ?? []
      if (declarations.length === 0) {
        return
      }
      selectors.add(rule.selector)
      pending.push({ rule, declarations })
    })
    if (!pending.length) {
      return baseCss
    }
    // 只为缺失声明可能命中的选择器建立索引，同一条件下仍以最后一条规则为准。
    const baseRoot = postcss.parse(baseCss)
    const baseRules = new Map<string, postcss.Rule>()
    baseRoot.walkRules((rule) => {
      if (selectors.has(rule.selector)) {
        baseRules.set(ruleKey(rule), rule)
      }
    })
    let changed = false
    for (const { rule, declarations } of pending) {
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
        changed = true
        continue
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
          changed = true
        }
      }
    }
    return changed ? baseRoot.toString() : baseCss
  }
  catch {
    return baseCss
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
            includeWebkit: !generated,
          },
        ].map((source) => {
          if (source === undefined) {
            return undefined
          }
          return {
            css: collectWebpackBareSelectorUserCss(source.css, { includeWebkit: source.includeWebkit ?? !source.processed }),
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
