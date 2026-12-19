import { describe, expect, it } from 'vitest'

import { hasNativeHBuilderXVersionLog } from './hbuilderx-local/version-log'

describe('HBuilderX 原生版本日志', () => {
  it.each([
    'HBuilder Version: 5.39',
    'HBuilder Version: 5.39.2026121901',
    'HBuilderX Version: 5.39',
    '启动信息\r\nHBuilderX Version: 5.39.0-alpha',
  ])('接受受支持的版本行：%s', (logs) => {
    expect(hasNativeHBuilderXVersionLog(logs)).toBe(true)
  })

  it.each([
    'HBuilder Version: 4.99',
    'HBuilderX Version: 6.0',
    'Some HBuilder Version: 5.39',
    'HBuilder Version: unknown',
  ])('拒绝不匹配的版本行：%s', (logs) => {
    expect(hasNativeHBuilderXVersionLog(logs)).toBe(false)
  })
})
