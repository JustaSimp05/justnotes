import { describe, expect, it } from 'vitest'
import { registerVersion, sortHistory } from './versionHistory'
import type { VersionEntry } from './versionHistory'

const entry = (version: string, firstRunAt: number, announced = true): VersionEntry => ({
  version,
  firstRunAt,
  notes: null,
  announced,
})

describe('registerVersion', () => {
  it('starts the history of a fresh install without announcing it', () => {
    const result = registerVersion([], '0.9.0', null, 10, false)
    expect(result.isNew).toBe(true)
    expect(result.updatedFrom).toBeNull()
    expect(result.entry).toMatchObject({ version: '0.9.0', firstRunAt: 10, announced: true })
  })

  it('announces the version of a device that already had notes but no history', () => {
    const result = registerVersion([], '0.9.0', null, 10, true)
    expect(result.entry.announced).toBe(false)
    expect(result.updatedFrom).toBeNull()
  })

  it('announces an update and says which version it comes from', () => {
    const result = registerVersion([entry('0.9.0', 10)], '0.10.0', null, 20, true)
    expect(result.isNew).toBe(true)
    expect(result.updatedFrom).toBe('0.9.0')
    expect(result.entry.announced).toBe(false)
  })

  it('does not change a version that is already written down', () => {
    const known = entry('0.9.0', 10, false)
    const result = registerVersion([known], '0.9.0', null, 99, true)
    expect(result.isNew).toBe(false)
    expect(result.entry).toBe(known)
  })
})

describe('sortHistory', () => {
  it('puts the newest first without changing the list it gets', () => {
    const list = [entry('a', 1), entry('c', 3), entry('b', 2)]
    expect(sortHistory(list).map((item) => item.version)).toEqual(['c', 'b', 'a'])
    expect(list.map((item) => item.version)).toEqual(['a', 'c', 'b'])
  })
})
