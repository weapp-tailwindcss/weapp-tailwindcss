import { describe, expect, it } from 'vitest'
import { resolveWebkitReplayOptions, withAuthorWebkitDeclarations } from '@/compat/author-webkit'
import { finalizeMiniProgramCss, normalizeMiniProgramGeneratedCssForPostcss } from '@/compat/mini-program-css'
import { createStyleHandler } from '@/handler'

describe('混合样式中的 WebKit 声明来源', () => {
  it('仅保护同一条件、选择器、值和优先级，并保持重复规则顺序', async () => {
    const source = '@media print{.a,.b{-webkit-appearance:none!important}.a,.b{-webkit-appearance:auto}}'
    const cssOptions = withAuthorWebkitDeclarations({}, [source, source])
    const css = '.a,.b{color:red;-webkit-appearance:auto}@media print{.a, .b{-webkit-appearance:none!important;-webkit-appearance:none;color:red}.a,.b{-webkit-appearance:auto;-webkit-appearance:button}.c{color:blue;-webkit-appearance:none!important}}'
    const normalized = await normalizeMiniProgramGeneratedCssForPostcss(css, { cssOptions })
    const result = finalizeMiniProgramCss(normalized, { cssOptions, cssPreflight: false })
    expect(result).toBe('.a,.b{color:red}@media print{.a, .b{-webkit-appearance:none!important;color:red}.a,.b{-webkit-appearance:auto}.c{color:blue}}')
  })

  it('对同一处理器的连续请求隔离来源，禁止缓存串用', async () => {
    const handler = createStyleHandler({ isMainChunk: true, autoprefixer: false })
    const css = '.a{-webkit-appearance:none;color:red}.b{-webkit-appearance:none;color:blue}'
    const apply = async (selector: string) => {
      const cssOptions = withAuthorWebkitDeclarations({}, [`${selector}{-webkit-appearance:none}`])
      return (await handler(css, { cssOptions })).css
    }
    expect(await apply('.a')).toBe('.a{-webkit-appearance:none;color:red}.b{color:blue}')
    expect(await apply('.b')).toBe('.a{color:red}.b{-webkit-appearance:none;color:blue}')
    expect(await apply('.a')).toBe('.a{-webkit-appearance:none;color:red}.b{color:blue}')
  })

  it('没有来源和名单的重放不携带额外选项，名单覆盖也不复制无关配置', () => {
    const options = { rem2rpx: false as const, cssPreflight: false as const }
    expect(resolveWebkitReplayOptions(withAuthorWebkitDeclarations(options, ['view{display:flex}']))).toBeUndefined()
    const list = ['-webkit-appearance']
    const replay = resolveWebkitReplayOptions({ ...options, preserveWebkitProperties: list })
    expect(replay?.preserveWebkitProperties).toEqual(list)
    expect(replay).not.toHaveProperty('rem2rpx')
    expect(replay).not.toHaveProperty('cssPreflight')
  })

  it('忽略注释、无效来源和严格模式，不改变原配置', () => {
    const options = Object.freeze({ authorCssPolicy: 'compat' as const })
    expect(withAuthorWebkitDeclarations(options, ['button{-webkit-appearance:none}'])).toBe(options)
    expect(withAuthorWebkitDeclarations(undefined, ['/* -webkit-appearance:none */', '.bad{-webkit-appearance:', 'view{color:red}'])).toBeUndefined()
  })
})
