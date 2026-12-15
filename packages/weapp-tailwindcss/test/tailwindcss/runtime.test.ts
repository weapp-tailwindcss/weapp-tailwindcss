import type { TailwindcssRuntimeLike } from '@/types'
import { describe, expect, it, vi } from 'vitest'
import { collectRuntimeClassSet } from '@/tailwindcss/runtime'

function createMockRuntime(
  options?: {
    syncSet?: Set<string>
    extractedSet?: Set<string>
    fallbackSet?: Set<string>
  },
) {
  const syncSet = options?.syncSet ?? new Set<string>()
  const extractedSet = options?.extractedSet ?? new Set<string>()
  const fallbackSet = options?.fallbackSet ?? new Set<string>()

  const runtime: TailwindcssRuntimeLike = {
    packageInfo: {
      name: 'tailwindcss',
      version: '4.2.4',
      rootPath: '/tmp/tailwindcss',
      packageJsonPath: '/tmp/tailwindcss/package.json',
      packageJson: {},
    } as any,
    majorVersion: 4,
    getClassSet: vi.fn(async () => fallbackSet),
    getClassSetSync: vi.fn(() => syncSet),
    extract: vi.fn(async () => ({
      classSet: extractedSet,
      classList: [...extractedSet],
    }) as any),
    options: {
      tailwind: {
        config: '/tmp/tailwind.config.js',
      },
    } as any,
  }

  return runtime
}

describe('tailwindcss runtime class set collection', () => {
  it('prefers extract result when force collecting to avoid stale sync cache', async () => {
    const staleSyncSet = new Set(['stale-only'])
    const freshExtractedSet = new Set(['2xl:text-[red]'])
    const runtime = createMockRuntime({
      syncSet: staleSyncSet,
      extractedSet: freshExtractedSet,
      fallbackSet: new Set(['fallback-only']),
    })

    const collected = await collectRuntimeClassSet(runtime, {
      force: true,
      skipRefresh: true,
    })

    expect(collected).toBe(freshExtractedSet)
    expect(collected.has('2xl:text-[red]')).toBe(true)
    expect(runtime.extract).toHaveBeenCalledTimes(1)
    expect(runtime.getClassSetSync).not.toHaveBeenCalled()
  })

  it('does not rescan an empty set already cached by the current extraction', async () => {
    const empty = new Set<string>()
    const runtime = createMockRuntime({ syncSet: empty, extractedSet: empty })
    expect(await collectRuntimeClassSet(runtime, { force: true })).toBe(empty)
    expect(runtime.getClassSet).not.toHaveBeenCalled()
  })

  it('falls back when force collecting v4 returns an empty extract result', async () => {
    const syncSet = new Set(['bg-[length:200rpx_100rpx]'])
    const extractedSet = new Set<string>()
    const runtime = createMockRuntime({
      syncSet,
      extractedSet,
      fallbackSet: new Set(['fallback-only']),
    })

    const collected = await collectRuntimeClassSet(runtime, {
      force: true,
      skipRefresh: true,
    })

    expect(collected).toBe(syncSet)
    expect(runtime.extract).toHaveBeenCalledTimes(1)
    expect(runtime.getClassSetSync).toHaveBeenCalledTimes(1)
  })

  it('can still use sync set on non-force path when extract is unavailable', async () => {
    const syncSet = new Set(['bg-[#123456]'])
    const runtime = createMockRuntime({
      syncSet,
      extractedSet: new Set<string>(),
      fallbackSet: new Set(['fallback-only']),
    })

    const collected = await collectRuntimeClassSet(runtime, {
      force: false,
      skipRefresh: true,
    })

    expect(collected).toBe(syncSet)
    expect(runtime.getClassSetSync).toHaveBeenCalledTimes(1)
  })
})
