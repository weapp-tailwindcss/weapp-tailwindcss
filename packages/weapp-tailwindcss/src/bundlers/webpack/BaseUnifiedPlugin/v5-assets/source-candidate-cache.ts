import type { SourceCandidateCollectorSnapshot, SourceCandidateStore } from '../../../../project-sources/candidates'
import type { SourceCandidateScanRoot } from '../../../shared/source-candidate-scan-signature'
import type { ResolvedSourceScan } from '../../../shared/source-scan'
import type { TailwindSourceEntry } from '@/tailwindcss/source-scan'
import path from 'node:path'
import { md5Hash } from '@/cache/md5'
import { resolveSourceScanPath, sourcePathApi } from '@/tailwindcss/source-scan'
import { isSourceCandidateRequest } from '../../../../project-sources/candidates'
import { forEachSourceCandidateFile, readSourceCandidateFile } from '../../../../project-sources/candidates/file-io'
import { resolveSourceCandidateScanFiles } from '../../../../project-sources/candidates/scan-root'
import { createSourceCandidateScanSignature } from '../../../shared/source-candidate-scan-signature'

export interface WebpackSourceCandidateCacheRecord {
  files: ReadonlySet<string>
  getSourceCandidatesForEntries: SourceCandidateStore['valuesForEntries']
  signatureHash: string
  tokenSources: ReturnType<SourceCandidateStore['sourcesForEntries']>
}

export interface WebpackSourceCandidateScanMemoryStats {
  entries: number
  files: number
  lastHit: boolean
  signatureHash?: string | undefined
  snapshots: number
}

interface CachedScan {
  revision: number
  files: Map<string, string>
  snapshot: SourceCandidateCollectorSnapshot
}

interface ResolveWebpackSourceCandidateCacheOptions {
  changedFiles?: Iterable<string> | undefined
  collector: SourceCandidateStore
  outDir: string | undefined
  root: string
  sourceScan: ResolvedSourceScan | undefined
  watchMode: boolean
}

const WEBPACK_SOURCE_CANDIDATE_SCAN_CACHE_MAX = 2

function trimScanCache(cache: Map<string, CachedScan>) {
  while (cache.size > WEBPACK_SOURCE_CANDIDATE_SCAN_CACHE_MAX) {
    const oldestKey = cache.keys().next().value
    if (oldestKey === undefined) {
      break
    }
    cache.delete(oldestKey)
  }
}

function collectWebpackSourceCandidateScanRoots(
  root: string,
  entries: TailwindSourceEntry[] | undefined,
  explicit: boolean,
) {
  const dedupedEntries = dedupeSourceEntries(entries)
  if (dedupedEntries?.length) {
    return [{
      entries: dedupedEntries,
      explicit,
      root,
    }]
  }
  if (explicit && dedupedEntries !== undefined) {
    return []
  }
  return [{
    entries: dedupedEntries,
    root,
  }]
}

function dedupeSourceEntries(entries: TailwindSourceEntry[] | undefined) {
  if (!entries?.length) {
    return entries
  }
  const seen = new Set<string>()
  const nextEntries: TailwindSourceEntry[] = []
  for (const entry of entries) {
    const key = JSON.stringify({
      base: path.resolve(entry.base),
      negated: entry.negated,
      pattern: entry.pattern,
    })
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    nextEntries.push(entry)
  }
  return nextEntries
}

function createWebpackSourceCandidateCacheRecord(
  collector: SourceCandidateStore,
  sourceScan: ResolvedSourceScan | undefined,
  signatureHash: string,
  files: ReadonlySet<string>,
): WebpackSourceCandidateCacheRecord {
  return {
    files,
    getSourceCandidatesForEntries: (entries, options) => collector.valuesForEntries(entries, options),
    signatureHash,
    tokenSources: collector.sourcesForEntries(sourceScan?.entries),
  }
}

function compactSnapshot(snapshot: SourceCandidateCollectorSnapshot): SourceCandidateCollectorSnapshot {
  return {
    candidatesById: [],
    cssCandidatesById: undefined,
    inlineExcludedCandidates: snapshot.inlineExcludedCandidates,
    inlineIncludedCandidates: snapshot.inlineIncludedCandidates,
    scanCandidatesById: snapshot.scanCandidatesById,
    sourceById: undefined,
    transformCandidatesById: undefined,
  }
}

function normalizeChangedFiles(changedFiles: Iterable<string> | undefined, root: string) {
  return changedFiles === undefined
    ? undefined
    : new Set([...changedFiles].map(file => resolveSourceScanPath(sourcePathApi(root, file).resolve(root, file))))
}

/** 构建器可能只报告目录，目录中的已缓存文件也要重新校验。 */
export function hasReportedChange(file: string, changes: ReadonlySet<string>) {
  const api = sourcePathApi(file)
  let current = file
  while (!changes.has(current)) {
    const parent = api.dirname(current)
    if (parent === current) {
      return false
    }
    current = parent
  }
  return true
}

async function readScanFile(file: string) {
  try {
    return await readSourceCandidateFile(file)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return undefined
    }
    throw error
  }
}

async function resolveScanFiles(roots: SourceCandidateScanRoot[], outDir: string | undefined) {
  const files = new Set<string>()
  await Promise.all(roots.map(async (root) => {
    const rootFiles = await resolveSourceCandidateScanFiles({
      entries: root.entries,
      explicit: root.explicit,
      filter: isSourceCandidateRequest,
      outDir,
      root: root.root,
    })
    for (const file of rootFiles) {
      files.add(resolveSourceScanPath(file))
    }
  }))
  return files
}

async function syncChangedScanFiles(
  collector: SourceCandidateStore,
  files: Map<string, string>,
  scanFiles: Set<string>,
  changedFiles: Set<string> | undefined,
) {
  for (const file of files.keys()) {
    if (scanFiles.has(file)) {
      continue
    }
    collector.remove(file)
    files.delete(file)
  }

  // 变更清单只对相邻的成功扫描有效。新文件和已报告的文件始终读内容，不能按时间戳跳过。
  const pending = changedFiles === undefined
    ? scanFiles
    : [...scanFiles].filter(file => !files.has(file) || hasReportedChange(file, changedFiles))
  await forEachSourceCandidateFile(pending, async (file) => {
    const source = await readScanFile(file)
    if (source === undefined) {
      collector.remove(file)
      files.delete(file)
      return
    }
    const hash = md5Hash(source)
    if (hash !== files.get(file)) {
      await collector.sync(file, source)
      files.set(file, hash)
    }
  })
}

export function createWebpackSourceCandidateScanCache() {
  const scans = new Map<string, CachedScan>()
  // 仅在同一次 compilation 中合并来源签名相同的 loader 和 processAssets 请求。
  const requests = new Map<string, Promise<WebpackSourceCandidateCacheRecord>>()
  let revision = 0
  let compiling = false
  let lastHit = false
  let lastSignatureHash: string | undefined

  function resolve(options: ResolveWebpackSourceCandidateCacheOptions) {
    const { root, sourceScan, outDir } = options
    const explicit = sourceScan?.explicit ?? false
    const roots = collectWebpackSourceCandidateScanRoots(root, sourceScan?.entries, explicit)
    const nextSignature = createSourceCandidateScanSignature({
      inlineCandidates: sourceScan?.inlineCandidates,
      outDir,
      roots,
      scanAllSources: !explicit,
    })
    const nextSignatureHash = md5Hash(nextSignature)
    if (!compiling) {
      return scan(options, roots, nextSignatureHash, ++revision)
    }
    let task = requests.get(nextSignatureHash)
    if (!task) {
      task = scan(options, roots, nextSignatureHash, revision)
      requests.set(nextSignatureHash, task)
      task.catch(() => {
        if (requests.get(nextSignatureHash) === task) {
          requests.delete(nextSignatureHash)
        }
      })
    }
    return task
  }

  async function scan(
    { changedFiles, collector, outDir, root, sourceScan, watchMode }: ResolveWebpackSourceCandidateCacheOptions,
    roots: SourceCandidateScanRoot[],
    nextSignatureHash: string,
    current: number,
  ) {
    const scanFiles = await resolveScanFiles(roots, outDir)
    const cachedScan = watchMode ? scans.get(nextSignatureHash) : undefined
    if (cachedScan) {
      collector.restore(cachedScan.snapshot)
    }
    else {
      collector.clearScan()
    }
    collector.syncInline(sourceScan?.inlineCandidates)
    const files = new Map(cachedScan?.files)
    // 失败、切换扫描范围或间隔一轮后不能只应用本轮增量。
    const consecutive = cachedScan?.revision === current - 1
    await syncChangedScanFiles(collector, files, scanFiles, consecutive ? normalizeChangedFiles(changedFiles, root) : undefined)
    const record = createWebpackSourceCandidateCacheRecord(collector, sourceScan, nextSignatureHash, scanFiles)
    if (current !== revision) {
      return record
    }
    if (watchMode) {
      scans.set(nextSignatureHash, { revision: current, files, snapshot: compactSnapshot(collector.snapshot()) })
      trimScanCache(scans)
    }
    else {
      scans.clear()
    }
    lastHit = Boolean(cachedScan)
    lastSignatureHash = nextSignatureHash
    return record
  }

  function getMemoryStats(): WebpackSourceCandidateScanMemoryStats {
    const cachedScans = [...scans.values()]
    return {
      entries: cachedScans.reduce((count, scan) => count + (scan.snapshot.scanCandidatesById?.length ?? scan.snapshot.candidatesById.length), 0),
      files: cachedScans.reduce((count, scan) => count + scan.files.size, 0),
      lastHit,
      signatureHash: lastSignatureHash,
      snapshots: scans.size,
    }
  }

  return {
    beginCompilation() {
      revision++
      compiling = true
      requests.clear()
    },
    endCompilation() {
      compiling = false
      requests.clear()
    },
    clear() {
      revision++
      compiling = false
      requests.clear()
      scans.clear()
      lastHit = false
      lastSignatureHash = undefined
    },
    getMemoryStats,
    resolve,
  }
}

export type WebpackSourceCandidateScanCache = ReturnType<typeof createWebpackSourceCandidateScanCache>
