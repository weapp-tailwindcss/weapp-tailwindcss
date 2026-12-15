export interface WebpackWatchChangedFileLists {
  modifiedFiles?: Iterable<string> | undefined
  removedFiles?: Iterable<string> | undefined
}

/** 保留 webpack 尚未提供变更集合与已确认本轮无变更之间的区别。 */
export function collectWebpackWatchChangedFiles(
  compiler: WebpackWatchChangedFileLists,
): Set<string> | undefined {
  const { modifiedFiles, removedFiles } = compiler
  if (modifiedFiles === undefined && removedFiles === undefined) {
    return undefined
  }
  return new Set([
    ...(modifiedFiles ?? []),
    ...(removedFiles ?? []),
  ])
}
