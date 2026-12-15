import { describe, expect, it } from 'vitest'
import { EDITOR_ACTIONS } from '../editor/editorActions'
import { listShortcuts, splitShortcut } from './shortcutList'

describe('splitShortcut', () => {
  it('splits a shortcut into the keys to press', () => {
    expect(splitShortcut('Ctrl+Shift+S')).toEqual(['Ctrl', 'Shift', 'S'])
    expect(splitShortcut('Tab')).toEqual(['Tab'])
  })
})

describe('listShortcuts', () => {
  it('lists every editor action that has a shortcut, in the order of the registry', () => {
    const fromRegistry = EDITOR_ACTIONS.filter((action) => action.shortcut).map(
      (action) => action.id,
    )
    const ids = listShortcuts().map((entry) => entry.id)
    expect(ids.slice(0, fromRegistry.length)).toEqual(fromRegistry)
  })

  it('does not list actions without a shortcut', () => {
    expect(listShortcuts().map((entry) => entry.id)).not.toContain('horizontalRule')
  })

  it('includes the link shortcut', () => {
    expect(listShortcuts()).toContainEqual({ id: 'link', keys: ['Ctrl', 'K'] })
  })

  it('has no two actions on the same keys', () => {
    const keys = listShortcuts().map((entry) => entry.keys.join('+'))
    expect(new Set(keys).size).toBe(keys.length)
  })
})
