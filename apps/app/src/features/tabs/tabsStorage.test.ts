import { describe, expect, it } from 'vitest'
import { emptyTabs, openTab } from './tabs'
import { TABS_STORAGE_KEY, loadTabs, saveTabs } from './tabsStorage'

function memory(initial?: string) {
  const values = new Map<string, string>(initial === undefined ? [] : [[TABS_STORAGE_KEY, initial]])
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

const note = (id: string) => ({ kind: 'note' as const, id })

describe('tabs storage', () => {
  it('gives back the same tabs, with the one that was shown', () => {
    const storage = memory()
    const state = openTab(openTab(openTab(emptyTabs, note('a')), note('b')), note('c'))
    saveTabs(storage, openTab(state, note('b')))
    const loaded = loadTabs(storage)
    expect(loaded.tabs).toEqual([note('a'), note('b'), note('c')])
    expect(loaded.active).toEqual(note('b'))
  })

  it('keeps only the ids, never the titles', () => {
    const storage = memory()
    saveTabs(storage, openTab(emptyTabs, note('a')))
    expect(storage.values.get(TABS_STORAGE_KEY)).toBe(
      '{"version":1,"tabs":[{"kind":"note","id":"a"}],"active":"note:a"}',
    )
  })

  it('forgets everything when there are no tabs', () => {
    const storage = memory()
    saveTabs(storage, openTab(emptyTabs, note('a')))
    saveTabs(storage, emptyTabs)
    expect(storage.values.has(TABS_STORAGE_KEY)).toBe(false)
    expect(loadTabs(storage)).toEqual(emptyTabs)
  })

  it('has no tabs when nothing was saved', () => {
    expect(loadTabs(memory())).toEqual(emptyTabs)
  })

  it.each([
    ['not json', '{oops'],
    ['null', 'null'],
    ['another version', '{"version":2,"tabs":[{"kind":"note","id":"a"}],"active":null}'],
    ['tabs that are not a list', '{"version":1,"tabs":"a","active":null}'],
  ])('ignores a value that is %s', (_name, raw) => {
    expect(loadTabs(memory(raw))).toEqual(emptyTabs)
  })

  it('skips the entries that are not tabs and the ones that are repeated', () => {
    const raw = JSON.stringify({
      version: 1,
      tabs: [
        note('a'),
        null,
        7,
        { kind: 'other', id: 'x' },
        { kind: 'note', id: '' },
        note('a'),
        note('b'),
      ],
      active: 'note:b',
    })
    const loaded = loadTabs(memory(raw))
    expect(loaded.tabs).toEqual([note('a'), note('b')])
    expect(loaded.active).toEqual(note('b'))
  })

  it('shows the last tab when the one that was shown is not there', () => {
    const raw = JSON.stringify({ version: 1, tabs: [note('a'), note('b')], active: 'note:gone' })
    expect(loadTabs(memory(raw)).active).toEqual(note('b'))
  })

  it('does not stop the app when the storage cannot be used', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadTabs(broken)).toEqual(emptyTabs)
    expect(() => saveTabs(broken, openTab(emptyTabs, note('a')))).not.toThrow()
    expect(() => saveTabs(broken, emptyTabs)).not.toThrow()
  })
})

describe('tabs storage with schedules', () => {
  it('remembers the schedules among the tabs', () => {
    const storage = memory()
    const state = openTab(openTab(emptyTabs, note('a')), { kind: 'schedule', id: 's' })
    saveTabs(storage, state)
    const loaded = loadTabs(storage)
    expect(loaded.tabs).toEqual([note('a'), { kind: 'schedule', id: 's' }])
    expect(loaded.active).toEqual({ kind: 'schedule', id: 's' })
  })
})
