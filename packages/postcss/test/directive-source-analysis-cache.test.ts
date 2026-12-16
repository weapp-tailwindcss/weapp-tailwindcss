import { describe, expect, it, vi } from 'vitest'
import { analyzeCssSourceDirectives } from '../src/compat/tailwindcss-v4/user-css/directives/source-analysis'
import { hasLocalCssImport, hasTailwindApplyDirective, hasTailwindNonRootGenerationDirectives, hasTailwindRootDirectives, hasTailwindSourceDirectives, postcss } from '../src/transform'

describe('生成指令的源码分析复用', () => {
  it('同一输入的多个规划查询只解析一次，并且按完整内容失效', () => {
    const parse = vi.spyOn(postcss, 'parse')
    try {
      const source = '@reference "./cache-fixture-theme.css";.cache-fixture{@apply flex}'
      expect(hasTailwindSourceDirectives(source)).toBe(true)
      expect(hasTailwindApplyDirective(source)).toBe(true)
      expect(hasTailwindNonRootGenerationDirectives(source)).toBe(true)
      expect(hasLocalCssImport(source)).toBe(false)
      expect(parse).toHaveBeenCalledOnce()
      expect(hasLocalCssImport(`${source}@import "./cache-fixture-new.css";`)).toBe(true)
      expect(parse).toHaveBeenCalledTimes(2)
    }
    finally {
      parse.mockRestore()
    }
  })

  it('隔离 import fallback 配置，并保留生成标记的 layer 语义', () => {
    const source = '@import "weapp-tailwindcss/utilities";.cache-option{}'
    expect(hasTailwindSourceDirectives(source, { importFallback: false })).toBe(false)
    expect(hasTailwindSourceDirectives(source, { importFallback: true })).toBe(true)
    expect(hasTailwindSourceDirectives(source, { importFallback: false })).toBe(false)
    const layer = '@layer theme{page{--cache-layer:1}}'
    expect(hasTailwindSourceDirectives(layer)).toBe(true)
    expect(hasTailwindSourceDirectives(`/*! tailwindcss v4.3.3 */${layer}`)).toBe(false)
    expect(hasTailwindSourceDirectives(layer, { ignoreLayer: true })).toBe(false)
    expect(hasTailwindNonRootGenerationDirectives(layer, { ignoreLayer: true })).toBe(false)
    expect(hasTailwindSourceDirectives('@layer components { .button { @apply inline-flex; } }', { ignoreLayer: true })).toBe(true)
  })

  it('同一源码切换图层和 import fallback 策略时复用一次解析，查询结果保持隔离', () => {
    const parse = vi.spyOn(postcss, 'parse')
    try {
      const source = '@import "weapp-tailwindcss/utilities";@layer cache-policy { .cache-policy { color: red } }'
      expect(hasTailwindSourceDirectives(source, { ignoreLayer: true })).toBe(false)
      expect(hasTailwindSourceDirectives(source, { ignoreLayer: true, importFallback: true })).toBe(true)
      expect(hasTailwindSourceDirectives(source, { ignoreLayer: false })).toBe(true)
      expect(hasTailwindNonRootGenerationDirectives(source, { ignoreLayer: true, importFallback: true })).toBe(false)
      expect(hasTailwindNonRootGenerationDirectives(source, { ignoreLayer: false, importFallback: true })).toBe(true)
      expect(hasTailwindRootDirectives(source, { importFallback: false })).toBe(false)
      expect(hasTailwindRootDirectives(source, { importFallback: true })).toBe(true)
      expect(hasTailwindSourceDirectives(source, { ignoreLayer: true })).toBe(false)
      expect(parse).toHaveBeenCalledOnce()
    }
    finally {
      parse.mockRestore()
    }
  })

  it('保留解析失败后的预处理器 fallback，以及无指令的占位标记语义', () => {
    const broken = '@config "./cache-failure.cjs";\n.bad {'
    expect(hasLocalCssImport(broken)).toBe(false)
    expect(hasTailwindSourceDirectives(broken)).toBe(true)
    expect(hasTailwindRootDirectives(broken)).toBe(true)
    const placeholder = '/*! weapp-tailwindcss generator-placeholder */'
    expect(hasTailwindSourceDirectives(placeholder)).toBe(true)
    expect(hasTailwindNonRootGenerationDirectives(placeholder)).toBe(true)
  })

  it('最多保留 64 份源码，最近查询的策略共享同一个 LRU 身份', () => {
    const sources = Array.from({ length: 64 }, (_, index) => `@layer cache-lru-${index};`)
    for (const source of sources) {
      analyzeCssSourceDirectives(source, {})
    }
    const parse = vi.spyOn(postcss, 'parse')
    try {
      analyzeCssSourceDirectives(sources[63]!, { ignoreLayer: true })
      expect(parse).not.toHaveBeenCalled()
      analyzeCssSourceDirectives('@layer cache-lru-overflow;', {})
      analyzeCssSourceDirectives(sources[63]!, {})
      expect(parse).toHaveBeenCalledOnce()
      analyzeCssSourceDirectives(sources[0]!, {})
      expect(parse).toHaveBeenCalledTimes(2)
    }
    finally {
      parse.mockRestore()
    }
  })

  it('源码字符预算限制保留量，超大输入不会挤走现有缓存', () => {
    const large = `/*${'a'.repeat(1_000_000)}*/@layer cache-budget-a;`
    const other = `/*${'b'.repeat(1_000_000)}*/@layer cache-budget-b;`
    const oversized = `/*${'c'.repeat(2_000_000)}*/@layer cache-budget-oversized;`
    const parse = vi.spyOn(postcss, 'parse')
    try {
      analyzeCssSourceDirectives(large, {})
      analyzeCssSourceDirectives(other, {})
      analyzeCssSourceDirectives(large, { ignoreLayer: true })
      expect(parse).toHaveBeenCalledTimes(3)
      analyzeCssSourceDirectives(oversized, {})
      analyzeCssSourceDirectives(oversized, { ignoreLayer: true })
      expect(parse).toHaveBeenCalledTimes(5)
      analyzeCssSourceDirectives(large, {})
      expect(parse).toHaveBeenCalledTimes(5)
    }
    finally {
      parse.mockRestore()
    }
  })

  it('普通声明无需解析即可确认没有指令，注释中的指令不会变成真信号', () => {
    const parse = vi.spyOn(postcss, 'parse')
    try {
      expect(hasTailwindNonRootGenerationDirectives('view,text{--tw-leading:var(--weapp-tw-invalid-reset)}')).toBe(false)
      expect(parse).not.toHaveBeenCalled()
      expect(hasTailwindApplyDirective('/* @apply flex; */.cache-comment{color:red}')).toBe(false)
    }
    finally {
      parse.mockRestore()
    }
  })
})
