import type { Declaration } from 'postcss'
import type { CssOptions } from '../types'
import { parseScssSource } from '../syntax/parse'

interface AuthorEvidence {
  authorWebkitDeclarations?: ReadonlyMap<string, true>
}

// 只索引当前来源实际写出的声明，不能把同名属性放行到其他规则或条件。
function declarationKey(decl: Declaration) {
  const path: string[] = []
  let parent = decl.parent
  while (parent && parent.type !== 'root') {
    if (parent.type === 'rule') {
      path.push(parent.selectors.join(','))
    }
    else if (parent.type === 'atrule' && parent.name !== 'layer') {
      path.push(`@${parent.name} ${parent.params.trim()}`)
    }
    parent = parent.parent
  }
  return JSON.stringify([path, decl.prop.toLowerCase(), decl.value, Boolean(decl.important)])
}

/** 在生成和框架自动加前缀前，从作者输入提取当前请求的声明来源。 */
export function withAuthorWebkitDeclarations(options: CssOptions | undefined, sources: Iterable<string>): CssOptions | undefined {
  if (options?.authorCssPolicy === 'compat') {
    return options
  }
  let declarations: Map<string, true> | undefined
  for (const source of sources) {
    if (!/-webkit-/i.test(source)) {
      continue
    }
    try {
      const root = parseScssSource(source)
      root.walkDecls(/^-webkit-/i, (decl) => {
        if (decl.parent?.type === 'rule') {
          declarations ??= new Map()
          declarations.set(declarationKey(decl), true)
        }
      })
    }
    catch {
      // 未能解析的输入交给原编译链路处理，不据此放宽清理策略。
    }
  }
  if (!declarations) {
    return options
  }
  // Map 的内容参与现有样式指纹，避免不同入口复用上次的声明来源。
  const resolved: CssOptions & AuthorEvidence = { ...options, authorWebkitDeclarations: declarations }
  return resolved
}

/** 只携带重放需要的前缀策略，避免把完整生成配置引入普通资产缓存。 */
export function resolveWebkitReplayOptions(options: CssOptions | undefined): CssOptions | undefined {
  const evidence = (options as AuthorEvidence | undefined)?.authorWebkitDeclarations
  if (!evidence && options?.preserveWebkitProperties === undefined) {
    return undefined
  }
  const replay: CssOptions & AuthorEvidence = {
    authorCssPolicy: options?.authorCssPolicy,
    preserveWebkitProperties: options?.preserveWebkitProperties,
    ...(evidence ? { authorWebkitDeclarations: evidence } : {}),
  }
  return replay
}

export function isAuthorWebkitDeclaration(decl: Declaration, options: Pick<CssOptions, 'authorCssPolicy'> | undefined) {
  const declarations = (options as AuthorEvidence | undefined)?.authorWebkitDeclarations
  return declarations !== undefined && options?.authorCssPolicy !== 'compat'
    && /^-webkit-/i.test(decl.prop) && declarations.has(declarationKey(decl))
}
