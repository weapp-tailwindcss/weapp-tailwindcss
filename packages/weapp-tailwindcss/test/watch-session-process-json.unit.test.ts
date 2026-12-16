import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createProcessCommandOwner } from '../../../scripts/demo-e2e-workflow/process-command'
import { cleanupFixture } from './fixtures/watch-session-process/cleanup.mts'
import { writeJsonFileSync } from './fixtures/watch-session-process/json-file.mjs'

describe('watch session identity files', () => {
  it('原子写入后的 JSON 可以被完整解析', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'watch-session-json-'))
    try {
      const file = path.join(directory, 'worker.json')
      writeJsonFileSync(file, { pid: 42, token: 'token' })
      expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ pid: 42, token: 'token' })
    }
    finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('半截身份 JSON 会继续等待，而不是立刻放弃清理', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'watch-session-json-'))
    const owner = createProcessCommandOwner()
    try {
      await writeFile(path.join(directory, 'spawned.json'), '')
      const result = await cleanupFixture(directory, 'token', false, undefined, owner, { deadlineMs: 40 })
      expect(result.verified).toBe(false)
      expect(result.errors.join('\n')).not.toContain('Unexpected end of JSON input')
      expect(result.errors.join('\n')).toContain('cleanup deadline')
    }
    finally {
      await owner.close()
      await rm(directory, { recursive: true, force: true })
    }
  })
})
