import { mkdtemp, mkdir, realpath, rm, stat, unlink, utimes, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWebpackSourceCandidateScanCache, hasReportedChange } from '@/bundlers/webpack/BaseUnifiedPlugin/v5-assets/source-candidate-cache'
import { createSourceCandidateCollector } from '@/project-sources/candidates'
import * as sourceCandidateFileIo from '@/project-sources/candidates/file-io'

describe('bundlers/webpack source candidate scan cache', () => {
  const createdDirs: string[] = []

  afterEach(async () => {
    vi.restoreAllMocks()
    await Promise.all(createdDirs.map(dir => rm(dir, { recursive: true, force: true })))
    createdDirs.length = 0
  })

  async function createFixture() {
    const root = await mkdtemp(path.join(os.tmpdir(), 'weapp-tw-webpack-source-cache-'))
    createdDirs.push(root)
    const src = path.join(root, 'src')
    await mkdir(src, { recursive: true })
    const pageA = path.join(src, 'a.tsx')
    const pageB = path.join(src, 'b.tsx')
    await writeFile(pageA, 'export const a = "w-1"', 'utf8')
    await writeFile(pageB, 'export const b = "w-2"', 'utf8')
    return {
      pageA: await realpath(pageA),
      pageB: await realpath(pageB),
      root,
    }
  }

  it('shares matching requests within a compilation and isolates different sources and later builds', async () => {
    const { pageA, pageB, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const request = (pattern: string, changedFiles: string[] = []) => cache.resolve({
      changedFiles,
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: { entries: [{ base: path.dirname(pageA), negated: false, pattern }], explicit: true },
      watchMode: true,
    })
    const read = vi.spyOn(sourceCandidateFileIo, 'readSourceCandidateFile')
    cache.beginCompilation()
    const [loader, asset, sibling] = await Promise.all([request('a.tsx'), request('a.tsx'), request('b.tsx')])
    expect(loader).toBe(asset)
    expect(read).toHaveBeenCalledTimes(2)
    expect(loader.files).toEqual(new Set([pageA]))
    expect(sibling.files).toEqual(new Set([pageB]))
    expect(sibling.getSourceCandidatesForEntries(undefined)).toEqual(new Set(['w-2']))
    cache.endCompilation()

    await writeFile(pageA, 'export const a = "w-4"')
    cache.beginCompilation()
    const next = await request('a.tsx', [path.join('src', 'a.tsx')])
    expect(next.getSourceCandidatesForEntries(undefined)).toEqual(new Set(['w-4']))
    expect(loader.getSourceCandidatesForEntries(undefined)).toEqual(new Set(['w-1']))
    expect(read).toHaveBeenCalledTimes(3)
    cache.endCompilation()

    cache.beginCompilation()
    read.mockRejectedValueOnce(new Error('临时读取失败'))
    await expect(request('a.tsx', [pageA])).rejects.toThrow('临时读取失败')
    expect((await request('a.tsx', [pageA])).files).toEqual(new Set([pageA]))
    cache.clear()
  })

  it('reuses watch scan snapshots and syncs changed source files incrementally', async () => {
    const { pageA, pageB, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const scan = {
      entries: [
        {
          base: path.join(root, 'src'),
          negated: false,
          pattern: '**/*.tsx',
        },
        {
          base: path.join(root, 'src'),
          negated: false,
          pattern: '**/*.tsx',
        },
      ],
      explicit: true,
    }

    const firstCollector = createSourceCandidateCollector()
    const firstSync = vi.spyOn(firstCollector, 'sync')
    const first = await cache.resolve({
      collector: firstCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: scan,
      watchMode: true,
    })
    expect(firstSync).toHaveBeenCalledTimes(2)
    expect(first.signatureHash).toMatch(/^[a-f0-9]{32}$/)
    expect(first.getSourceCandidatesForEntries(scan.entries)).toEqual(new Set(['w-1', 'w-2']))
    expect(cache.getMemoryStats()).toMatchObject({
      files: 2,
      lastHit: false,
      snapshots: 1,
    })
    expect(cache.getMemoryStats().signatureHash).toMatch(/^[a-f0-9]{32}$/)

    const secondCollector = createSourceCandidateCollector()
    const secondSync = vi.spyOn(secondCollector, 'sync')
    const second = await cache.resolve({
      collector: secondCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: scan,
      watchMode: true,
    })
    expect(secondSync).not.toHaveBeenCalled()
    expect(second.getSourceCandidatesForEntries(scan.entries)).toEqual(new Set(['w-1', 'w-2']))
    expect(cache.getMemoryStats()).toMatchObject({
      files: 2,
      lastHit: true,
      snapshots: 1,
    })

    await writeFile(pageA, 'export const a = "w-3"', 'utf8')
    const thirdCollector = createSourceCandidateCollector()
    const thirdSync = vi.spyOn(thirdCollector, 'sync')
    const third = await cache.resolve({
      changedFiles: [pageA],
      collector: thirdCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: scan,
      watchMode: true,
    })
    expect(thirdSync).toHaveBeenCalledTimes(1)
    expect(thirdSync).toHaveBeenCalledWith(pageA, 'export const a = "w-3"')
    expect(thirdSync).not.toHaveBeenCalledWith(pageB, expect.any(String))
    expect(third.getSourceCandidatesForEntries(scan.entries)).toEqual(new Set(['w-2', 'w-3']))
    expect(cache.getMemoryStats()).toMatchObject({
      files: 2,
      lastHit: true,
      snapshots: 1,
    })
  })

  it('syncs changed scan files when webpack does not report changed files', async () => {
    const { pageA, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [
        {
          base: path.join(root, 'src'),
          negated: false,
          pattern: '**/*.tsx',
        },
      ],
      explicit: true,
    }

    const first = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })
    expect(first.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['w-1', 'w-2']))

    await new Promise(resolve => setTimeout(resolve, 20))
    await writeFile(pageA, 'export const a = "bg-[#111111]"', 'utf8')

    const secondCollector = createSourceCandidateCollector()
    const secondSync = vi.spyOn(secondCollector, 'sync')
    const second = await cache.resolve({
      collector: secondCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })

    expect(secondSync).toHaveBeenCalledWith(pageA, 'export const a = "bg-[#111111]"')
    expect(second.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['bg-[#111111]', 'w-2']))
  })

  it('skips reading unchanged files when webpack reports the changed set', async () => {
    const { pageA, pageB, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [{ base: path.join(root, 'src'), negated: false, pattern: '**/*.tsx' }],
      explicit: true,
    }

    await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })

    await writeFile(pageA, 'export const a = "w-3"', 'utf8')
    const readSourceCandidateFile = vi.spyOn(sourceCandidateFileIo, 'readSourceCandidateFile')
    const secondCollector = createSourceCandidateCollector()
    const secondSync = vi.spyOn(secondCollector, 'sync')
    const second = await cache.resolve({
      changedFiles: [pageA],
      collector: secondCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })

    expect(secondSync).toHaveBeenCalledWith(pageA, 'export const a = "w-3"')
    expect(secondSync).not.toHaveBeenCalledWith(pageB, expect.any(String))
    expect(readSourceCandidateFile).toHaveBeenCalledTimes(1)
    expect(readSourceCandidateFile).toHaveBeenCalledWith(pageA)
    expect(second.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['w-2', 'w-3']))
  })

  it.each([
    ['/repo/src/view.tsx', '/repo/src', true],
    ['/repo/src/view.tsx', '/', true],
    ['/repo/src/view.tsx', '/repo/s', false],
    ['D:\\repo\\src\\view.tsx', 'D:\\repo\\src', true],
    ['D:\\repo\\src\\view.tsx', 'D:\\', true],
    ['D:\\repo\\src\\view.tsx', 'C:\\', false],
    ['src/view.tsx', 'src', true],
  ] as const)('checks changed parents of %s under %s', (file, directory, expected) => {
    expect(hasReportedChange(file, new Set([directory]))).toBe(expected)
  })

  it('does not stat or read unchanged cached files when webpack explicitly reports no changes', async () => {
    const { root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [{ base: path.join(root, 'src'), negated: false, pattern: '**/*.tsx' }],
      explicit: true,
    }

    const initial = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })
    const readSourceCandidateFile = vi.spyOn(sourceCandidateFileIo, 'readSourceCandidateFile')
    const next = await cache.resolve({
      changedFiles: [],
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })

    expect(readSourceCandidateFile).not.toHaveBeenCalled()
    expect(next.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(initial.getSourceCandidatesForEntries(sourceScan.entries))
    expect(next.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['w-1', 'w-2']))
  })

  it.each(['unknown', 'file', 'directory', 'revisited'] as const)('syncs same-size edits with equal timestamps and %s changes', async (mode) => {
    const { pageA, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [
        {
          base: path.join(root, 'src'),
          negated: false,
          pattern: '**/*.tsx',
        },
      ],
      explicit: true,
    }

    await writeFile(pageA, 'export const a = "bg-[#123]"', 'utf8')
    const fixedTime = new Date('2025-01-01T00:00:00Z')
    await utimes(pageA, fixedTime, fixedTime)
    const originalStats = await stat(pageA)
    const originalModifiedAt = originalStats.mtime

    const first = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })
    expect(first.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['bg-[#123]', 'w-2']))

    await writeFile(pageA, 'export const a = "bg-[#124]"', 'utf8')
    await utimes(pageA, originalStats.atime, originalModifiedAt)

    if (mode === 'revisited') {
      await cache.resolve({
        changedFiles: [pageA],
        collector: createSourceCandidateCollector(),
        outDir: path.join(root, 'dist'),
        root,
        sourceScan: { ...sourceScan, entries: [] },
        watchMode: true,
      })
    }
    const secondCollector = createSourceCandidateCollector()
    const secondSync = vi.spyOn(secondCollector, 'sync')
    const secondSyncFile = vi.spyOn(secondCollector, 'syncFile')
    const second = await cache.resolve({
      changedFiles: { unknown: undefined, file: [pageA], directory: [path.dirname(pageA)], revisited: [] }[mode],
      collector: secondCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })

    expect(secondSync).toHaveBeenCalledWith(pageA, 'export const a = "bg-[#124]"')
    expect(secondSyncFile).not.toHaveBeenCalled()
    expect(second.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set(['bg-[#124]', 'w-2']))
  })

  it('keeps distinct cache records behind short signature hashes', async () => {
    const { root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [
        {
          base: path.join(root, 'src'),
          negated: false,
          pattern: '**/*.tsx',
        },
      ],
      explicit: true,
    }
    const first = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: true,
    })
    const second = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: {
        ...sourceScan,
        inlineCandidates: {
          excluded: new Set(),
          included: new Set(['inline-token']),
        },
      },
      watchMode: true,
    })

    expect(first.signatureHash).not.toBe(second.signatureHash)
    expect(cache.getMemoryStats()).toMatchObject({
      snapshots: 2,
    })
  })

  it('removes deleted scan files and trims old watch cache snapshots', async () => {
    const { pageA, root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const createSourceScan = (pattern: string) => ({
      entries: [{
        base: path.join(root, 'src'),
        negated: false,
        pattern,
      }],
      explicit: true,
    })
    const scan = createSourceScan('**/*.tsx')

    await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: scan,
      watchMode: true,
    })
    await unlink(pageA)

    const changedCollector = createSourceCandidateCollector()
    const remove = vi.spyOn(changedCollector, 'remove')
    const second = await cache.resolve({
      changedFiles: [pageA],
      collector: changedCollector,
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: scan,
      watchMode: true,
    })

    expect(remove).toHaveBeenCalledWith(pageA)
    expect(second.getSourceCandidatesForEntries(scan.entries)).toEqual(new Set(['w-2']))

    await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: createSourceScan('a.tsx'),
      watchMode: true,
    })
    await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan: createSourceScan('b.tsx'),
      watchMode: true,
    })

    expect(cache.getMemoryStats().snapshots).toBe(2)
  })

  it('does not keep watch snapshots for explicit empty source entries', async () => {
    const { root } = await createFixture()
    const cache = createWebpackSourceCandidateScanCache()
    const sourceScan = {
      entries: [],
      explicit: true,
    }

    const result = await cache.resolve({
      collector: createSourceCandidateCollector(),
      outDir: path.join(root, 'dist'),
      root,
      sourceScan,
      watchMode: false,
    })

    expect(result.getSourceCandidatesForEntries(sourceScan.entries)).toEqual(new Set())
    expect(cache.getMemoryStats()).toMatchObject({
      files: 0,
      lastHit: false,
      snapshots: 0,
    })
  })
})
