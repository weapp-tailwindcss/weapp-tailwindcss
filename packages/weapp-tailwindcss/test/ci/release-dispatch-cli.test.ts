import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const repository = 'weapp-tailwindcss/weapp-tailwindcss'
const script = path.resolve(import.meta.dirname, '../../../../scripts/ci/release-dispatch.mjs')
const pullRequest = {
  number: 1393,
  state: 'closed',
  merged: true,
  merge_commit_sha: 'b'.repeat(40),
  base: { ref: 'main', repo: { full_name: repository } },
  head: { ref: 'release/pnpm-version', repo: { full_name: repository } },
}
const event = { action: 'closed', repository: { full_name: repository }, pull_request: pullRequest }

describe('发布分发 CLI 的公共仓库事件入口', () => {
  let cwd: string
  let output: string

  beforeEach(async () => {
    cwd = await mkdtemp(path.join(tmpdir(), 'weapp-release-dispatch-'))
    output = path.join(cwd, 'github output')
  })

  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true })
  })

  async function run(eventName: string, payload: unknown, args = ['--classify', '--github-output', output]) {
    const eventPath = path.join(cwd, 'event.json')
    await writeFile(eventPath, JSON.stringify(payload))
    return spawnSync(process.execPath, [script, ...args], {
      cwd,
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: eventName,
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_REPOSITORY: repository,
        GH_TOKEN: undefined,
        GITHUB_TOKEN: undefined,
      },
    })
  }

  it('pull_request closed 能识别受管版本 PR，不需要网络或写权限', async () => {
    const result = await run('pull_request', event)
    expect(result.status, result.stderr).toBe(0)
    expect(await readFile(output, 'utf8')).toBe('dispatch=true\n')
    expect(result.stdout).toContain('已识别受管版本 PR')
  })

  it.each([
    { ...event, pull_request: { ...pullRequest, merged: false } },
    { ...event, pull_request: { ...pullRequest, head: { ...pullRequest.head, ref: 'fix/example' } } },
    { ...event, pull_request: { ...pullRequest, head: { ...pullRequest.head, repo: { full_name: 'fork/repo' } } } },
    { ...event, action: 'opened' },
  ])('普通、未合并或错误来源的 PR 不进入写权限 job %#', async (payload) => {
    const result = await run('pull_request', payload)
    expect(result.status, result.stderr).toBe(0)
    expect(await readFile(output, 'utf8')).toBe('dispatch=false\n')
  })

  it.each(['pull_request_target', 'push', 'workflow_dispatch'])('拒绝旧入口或其他事件 %s', async (eventName) => {
    const result = await run(eventName, event)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('发布调度仅接受真实 pull_request 合并事件')
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('不完整分类参数不得创建输出', async () => {
    const result = await run('pull_request', event, ['--classify'])
    expect(result.status).not.toBe(0)
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
