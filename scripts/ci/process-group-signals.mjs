import assert from 'node:assert/strict'
import process from 'node:process'
import { execa } from 'execa'

/** 验证指定进程组是否仍含活进程。无法解析快照时必须抛错，不能放行收尾。 */
export function hasLiveGroupMembers(table, group) {
  const rows = table.trim() ? table.trim().split('\n').map(line => line.trim().split(/\s+/)) : []
  assert.ok(rows.every(([pgid]) => /^\d+$/.test(pgid)), '无法确认进程组状态：ps 输出无效（进程组编号）')
  const members = rows.filter(([pgid]) => Number(pgid) === group)
  assert.ok(members.every(([, state]) => /^[A-Z]/.test(state ?? '')), `无法确认进程组状态：ps 输出无效（目标组 ${group}：${members.map(row => row.join(' ')).join(', ')}）`)
  return members.some(([, state]) => !state.startsWith('Z'))
}

/** 向本轮拥有的 POSIX 进程组发信号，并安全处理 macOS 已退出僵尸组的 EPERM。 */
export async function signalOwnedProcessGroup(
  group,
  signal,
  kill = process.kill.bind(process),
  readGroups = async () => (await execa('ps', ['-A', '-o', 'pgid=,stat='])).stdout,
  platform = process.platform,
) {
  try {
    kill(-group, signal)
    return true
  }
  catch (error) {
    if (error.code === 'ESRCH') {
      return false
    }
    if (platform === 'darwin' && error.code === 'EPERM') {
      try {
        if (!hasLiveGroupMembers(await readGroups(), group)) {
          return false
        }
      }
      catch (snapshotError) {
        throw new AggregateError([error, snapshotError], '无法确认 EPERM 进程组是否仍有活进程', { cause: error })
      }
    }
    throw error
  }
}
