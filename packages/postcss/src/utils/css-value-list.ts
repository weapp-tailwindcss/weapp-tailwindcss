/**
 * 按顶层逗号拆分 CSS 值列表，保留括号、引号字符串及转义序列内部的逗号。
 *
 * @internal
 */
export function splitTopLevelCommaList(value: string) {
  const parts: string[] = []
  let start = 0
  let depth = 0
  let quote: string | undefined
  let escaped = false

  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (char === '\\') {
      escaped = true
      continue
    }
    if (quote) {
      if (char === quote) {
        quote = undefined
      }
      continue
    }
    if (char === '"' || char === '\'') {
      quote = char
      continue
    }
    if (char === '(') {
      depth++
      continue
    }
    if (char === ')') {
      depth = Math.max(0, depth - 1)
      continue
    }
    if (char === ',' && depth === 0) {
      parts.push(value.slice(start, i))
      start = i + 1
    }
  }

  parts.push(value.slice(start))
  return parts
}
