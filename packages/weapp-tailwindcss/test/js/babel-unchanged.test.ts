import type { IJsHandlerOptions } from '@/types'
import { describe, expect, it, vi } from 'vitest'
import { babelParse, jsHandler } from '@/js/babel'
import { isUnchangedScript } from '@/js/babel/unchanged'
import { defaultJsPreserveClass } from '@/js/default-preserve'

const options: IJsHandlerOptions = {
  classNameSet: new Set(['w-[10px]', 'flex', 'p-1.5']),
  jsPreserveClass: defaultJsPreserveClass,
  generateMap: false,
}

describe('Babel 无改写脚本的字面量检查', () => {
  it.each(['', 'const s = "flex unknown"', 'require("module"); fn("no-match");'.repeat(5000)])('无需变换时保持原文 %#', (source) => {
    expect(isUnchangedScript(babelParse(source), options)).toBe(true)
    expect(jsHandler(source, options)).toEqual({ code: source })
  })

  it.each([
    'const a = "unmatched"; const b = "w-[10px] w-[10px]"',
    'const b = `flex ${value} p-1.5`',
    String.raw`const b = "w-\u005b10px\u005d"`,
    'eval(\'const nested = "w-[10px]"\')',
  ])('需要变换时与完整路径一致 %s', (source) => {
    expect(isUnchangedScript(babelParse(source), options)).toBe(false)
    const full = jsHandler(source, { ...options, generateMap: true })
    expect(full.code).not.toBe(source)
    expect(jsHandler(source, options).code).toBe(full.code)
  })

  it('保留依赖图、映射、表达式和自定义策略的完整语义', () => {
    const ast = babelParse('const s = "unknown"')
    const preserve = vi.fn(() => false)
    for (const extra of [
      { moduleGraph: {} as IJsHandlerOptions['moduleGraph'] },
      { moduleSpecifierReplacements: { from: 'to' } },
      { generateMap: true },
      { wrapExpression: true },
      { alwaysEscape: true },
      { classNameSet: new (class extends Set<string> {})() },
      { jsPreserveClass: preserve },
      { escapeMap: { get x(): string { throw new Error('预检不能调用自定义 getter') } } },
    ]) {
      expect(isUnchangedScript(ast, { ...options, ...extra })).toBe(false)
    }
    expect(preserve).not.toHaveBeenCalled()
  })
})
