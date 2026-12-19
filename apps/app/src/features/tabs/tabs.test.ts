import { describe, expect, it } from 'vitest'
import { closeTab, emptyTabs, openTab, reconcileTabs, tabKey } from './tabs'
import type { Tab } from './tabs'

const note = (id: string): Tab => ({ kind: 'note', id })
const ids = (tabs: Tab[]) => tabs.map((tab) => tab.id)

function opened(...names: string[]) {
  return names.reduce((state, name) => openTab(state, note(name)), emptyTabs)
}

describe('openTab', () => {
  it('adds the tab at the end and shows it', () => {
    const state = opened('a', 'b')
    expect(ids(state.tabs)).toEqual(['a', 'b'])
    expect(state.active).toEqual(note('b'))
  })

  it('only shows a tab that is already open, without moving it', () => {
    const state = openTab(opened('a', 'b', 'c'), note('a'))
    expect(ids(state.tabs)).toEqual(['a', 'b', 'c'])
    expect(state.active).toEqual(note('a'))
  })

  it('does not mix a note with something else that has the same id', () => {
    expect(tabKey(note('x'))).toBe('note:x')
  })
})

describe('closeTab', () => {
  it('shows the next tab when the one shown is closed', () => {
    const state = closeTab(openTab(opened('a', 'b', 'c'), note('b')), note('b'))
    expect(ids(state.tabs)).toEqual(['a', 'c'])
    expect(state.active).toEqual(note('c'))
  })

  it('shows the one before when the last one is closed', () => {
    const state = closeTab(opened('a', 'b', 'c'), note('c'))
    expect(state.active).toEqual(note('b'))
  })

  it('has nothing shown when the only tab is closed', () => {
    expect(closeTab(opened('a'), note('a'))).toEqual(emptyTabs)
  })

  it('keeps what is shown when another tab is closed', () => {
    const state = closeTab(opened('a', 'b', 'c'), note('a'))
    expect(ids(state.tabs)).toEqual(['b', 'c'])
    expect(state.active).toEqual(note('c'))
  })

  it('does nothing for a tab that is not open', () => {
    const state = opened('a')
    expect(closeTab(state, note('zzz'))).toBe(state)
  })
})

describe('reconcileTabs', () => {
  it('gives back the same object when every tab can be shown', () => {
    const state = opened('a', 'b')
    expect(reconcileTabs(state, () => true)).toBe(state)
  })

  it('takes out the tabs that cannot be shown and moves to a tab that can', () => {
    const state = reconcileTabs(opened('a', 'b', 'c'), (tab) => tab.id === 'a')
    expect(ids(state.tabs)).toEqual(['a'])
    expect(state.active).toEqual(note('a'))
  })
})

describe('tabs of different kinds', () => {
  const schedule = (id: string): Tab => ({ kind: 'schedule', id })

  it('does not mix a note with a schedule that has the same id', () => {
    const state = openTab(openTab(emptyTabs, note('x')), schedule('x'))
    expect(state.tabs).toEqual([note('x'), schedule('x')])
    expect(tabKey(schedule('x'))).toBe('schedule:x')
    expect(closeTab(state, schedule('x')).tabs).toEqual([note('x')])
  })

  it('takes out only the kind that cannot be shown', () => {
    const state = openTab(openTab(emptyTabs, note('a')), schedule('b'))
    const view = reconcileTabs(state, (tab) => tab.kind === 'note')
    expect(view.tabs).toEqual([note('a')])
    expect(view.active).toEqual(note('a'))
  })
})
