import { describe, expect, it } from 'vitest'
import { collectWebpackWatchChangedFiles } from '@/bundlers/webpack/shared/watch-changed-files'

describe('collectWebpackWatchChangedFiles', () => {
  it('keeps an unavailable change set unknown', () => {
    expect(collectWebpackWatchChangedFiles({})).toBeUndefined()
  })

  it('returns an empty set when webpack explicitly reports no changes', () => {
    expect(collectWebpackWatchChangedFiles({ modifiedFiles: new Set() })).toEqual(new Set())
  })

  it('combines modified and removed files', () => {
    expect(collectWebpackWatchChangedFiles({
      modifiedFiles: new Set(['page.tsx']),
      removedFiles: new Set(['old-page.tsx']),
    })).toEqual(new Set(['page.tsx', 'old-page.tsx']))
  })
})
