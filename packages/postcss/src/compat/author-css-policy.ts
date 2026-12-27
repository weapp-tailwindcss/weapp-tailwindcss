import type { IStyleHandlerOptions } from '../types'

/** 解析作者 CSS 的兼容清理策略，生成 CSS 始终使用严格兼容清理。 */
export function resolveCssCompatibilityOrigin(
  options: Pick<IStyleHandlerOptions, 'cssOrigin' | 'cssOptions'>,
): 'author' | 'generated' {
  if (options.cssOrigin === 'author' && options.cssOptions?.authorCssPolicy !== 'compat') {
    return 'author'
  }
  return 'generated'
}
