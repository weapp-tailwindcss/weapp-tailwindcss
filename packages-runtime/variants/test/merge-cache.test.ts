import { beforeEach, describe, expect, it, vi } from 'vitest'

const { extendTailwindMergeCalls } = vi.hoisted(() => ({
  extendTailwindMergeCalls: vi.fn(),
}))

vi.mock('@weapp-tailwindcss/merge', async () => {
  const actual = await vi.importActual<typeof import('@weapp-tailwindcss/merge')>('@weapp-tailwindcss/merge')

  return {
    ...actual,
    create: (options?: Parameters<typeof actual.create>[0]) => {
      const runtime = actual.create(options)
      return {
        ...runtime,
        extendTailwindMerge: (...args: Parameters<typeof runtime.extendTailwindMerge>) => {
          extendTailwindMergeCalls(...args)
          return runtime.extendTailwindMerge(...args)
        },
      }
    },
  }
})

import { create as createVariants } from '@/index'

const twMergeConfig = {
  extend: {
    classGroups: {
      'font-size': [{ text: ['32'] }],
    },
  },
}

describe('variants merge cache', () => {
  beforeEach(() => {
    extendTailwindMergeCalls.mockClear()
  })

  it('reuses a configured merger across repeated cn calls', () => {
    const runtime = createVariants(undefined, { twMergeConfig })
    const aggregate = runtime.cn('text-32', 'text-surface-700')

    for (let index = 0; index < 1_000; index += 1) {
      expect(aggregate()).toBe('text-32 text-surface-700')
    }

    expect(extendTailwindMergeCalls).toHaveBeenCalledTimes(1)
  })

  it('reuses a configured merger across alternating tv components', () => {
    const runtime = createVariants(undefined, { twMergeConfig })
    const buttons = Array.from({ length: 2 }, () => runtime.tv({
      base: 'text-32 text-surface-700',
    }))

    for (let index = 0; index < 10; index += 1) {
      for (const button of buttons) {
        expect(button()).toBe('text-32 text-surface-700')
      }
    }

    expect(extendTailwindMergeCalls).toHaveBeenCalledTimes(1)
  })

  it('keeps distinct merger configs cached independently across alternating tv components', () => {
    const runtime = createVariants()
    const buttons = [
      runtime.tv(
        { base: 'text-32 text-surface-700' },
        { twMergeConfig: twMergeConfig },
      ),
      runtime.tv(
        { base: 'text-34 text-surface-700' },
        {
          twMergeConfig: {
            extend: {
              classGroups: {
                'font-size': [{ text: ['34'] }],
              },
            },
          },
        },
      ),
    ]

    for (let index = 0; index < 10; index += 1) {
      for (const button of buttons) {
        expect(button()).toContain('text-surface-700')
      }
    }

    expect(extendTailwindMergeCalls).toHaveBeenCalledTimes(2)
  })

  it('keeps separately created merger configs isolated', () => {
    const runtime = createVariants()
    const firstConfig = {
      extend: {
        classGroups: {
          'font-size': [{ text: ['32'] }],
        },
      },
    }
    const secondConfig = {
      extend: {
        classGroups: {
          'font-size': [{ text: ['34'] }],
        },
      },
    }

    expect(runtime.cn('text-32', 'text-surface-700')({ twMergeConfig: firstConfig })).toBe('text-32 text-surface-700')
    expect(runtime.cn('text-34', 'text-surface-700')({ twMergeConfig: secondConfig })).toBe('text-34 text-surface-700')
    expect(runtime.cn('text-32', 'text-surface-700')({ twMergeConfig: secondConfig })).toBe('text-surface-700')
    expect(extendTailwindMergeCalls).toHaveBeenCalledTimes(3)
  })
})
