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
    expect(listShortcuts()).toContainEqual({ id: 'link', keys: ['Ctrl', 'K'], changed: false })
  })

  it('has no two actions on the same keys', () => {
    const keys = listShortcuts().map((entry) => entry.keys.join('+'))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('shows the shortcut the user chose and marks it as changed', () => {
    const entries = listShortcuts({ bold: 'Ctrl+Alt+J' })
    expect(entries.find((entry) => entry.id === 'bold')).toEqual({
      id: 'bold',
      keys: ['Ctrl', 'Alt', 'J'],
      changed: true,
    })
    expect(entries.find((entry) => entry.id === 'italic')?.changed).toBe(false)
  })
})
