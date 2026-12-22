import { expect, it } from 'vitest'
import { pruneLock } from '../lock.mjs'
import { parseLockDocuments, stringifyLockDocuments } from '../published.mjs'

it('裁剪依赖图时保留 pnpm 12 锁文件前置文档', () => {
  const source = `---
lockfileVersion: '9.0'
importers:
  .:
    packageManagerDependencies:
      pnpm:
        specifier: 12.29.0
        version: 12.29.0
---
lockfileVersion: '9.0'
settings: {}
importers:
  .:
    dependencies:
      visible:
        specifier: 1.0.0
        version: 1.0.0
packages:
  visible@1.0.0:
    resolution:
      integrity: sha512-visible
  unused@1.0.0:
    resolution:
      integrity: sha512-unused
snapshots:
  visible@1.0.0: {}
  unused@1.0.0: {}
`
  const parsed = parseLockDocuments(source)
  const pruned = pruneLock(parsed.lock, parsed.lock.importers['.'])
  const serialized = stringifyLockDocuments(parsed.bootDocuments, pruned)
  const roundTrip = parseLockDocuments(serialized)

  expect(roundTrip.bootDocuments).toEqual(parsed.bootDocuments)
  expect(Object.keys(roundTrip.lock.packages)).toEqual(['visible@1.0.0'])
  expect(roundTrip.lock.importers['.'].dependencies.visible.version).toBe('1.0.0')
})
