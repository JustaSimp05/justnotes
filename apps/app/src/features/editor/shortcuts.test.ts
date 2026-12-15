import { describe, expect, it } from 'vitest'
import { EDITOR_ACTIONS } from './editorActions'
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_IDS,
  canonicalShortcut,
  resolveShortcuts,
  sameShortcut,
  shortcutFromEvent,
} from './shortcuts'

function press(init: Partial<KeyboardEventInit>) {
  return new KeyboardEvent('keydown', init)
}

describe('canonicalShortcut', () => {
  it('writes the modifiers in one order and the letter in capitals', () => {
    expect(canonicalShortcut('shift+ctrl+s')).toBe('Ctrl+Shift+S')
    expect(canonicalShortcut('Alt+Ctrl+1')).toBe('Ctrl+Alt+1')
    expect(canonicalShortcut('Tab')).toBe('Tab')
  })

  it('compares two writings of the same keys as equal', () => {
    expect(sameShortcut('Ctrl+shift+b', 'Shift+Ctrl+B')).toBe(true)
    expect(sameShortcut('Ctrl+B', 'Ctrl+I')).toBe(false)
  })
})

describe('shortcutFromEvent', () => {
  it('reads letters and digits from the physical key', () => {
    expect(shortcutFromEvent(press({ code: 'KeyB', key: 'b', ctrlKey: true }))).toBe('Ctrl+B')
    expect(
      shortcutFromEvent(press({ code: 'Digit1', key: '¡', ctrlKey: true, altKey: true })),
    ).toBe('Ctrl+Alt+1')
  })

  it('counts Cmd as Ctrl and keeps the order of the modifiers', () => {
    const event = press({ code: 'KeyS', key: 'S', metaKey: true, shiftKey: true })
    expect(shortcutFromEvent(event)).toBe('Ctrl+Shift+S')
  })

  it('reads named keys', () => {
    expect(shortcutFromEvent(press({ code: 'Tab', key: 'Tab', shiftKey: true }))).toBe('Shift+Tab')
  })

  it('waits while only modifiers are down', () => {
    expect(shortcutFromEvent(press({ code: 'ControlLeft', key: 'Control', ctrlKey: true }))).toBe(
      null,
    )
    expect(shortcutFromEvent(press({ code: 'ShiftLeft', key: 'Shift', shiftKey: true }))).toBe(null)
  })
})

describe('defaults', () => {
  it('has the shortcut of every editor action that shows one, and the link', () => {
    for (const action of EDITOR_ACTIONS) {
      expect(DEFAULT_SHORTCUTS[action.id]).toBe(action.shortcut)
    }
    expect(DEFAULT_SHORTCUTS.link).toBe('Ctrl+K')
    expect(SHORTCUT_IDS).toContain('link')
  })
})

describe('resolveShortcuts', () => {
  it('uses the defaults when nothing was changed', () => {
    expect(resolveShortcuts()).toEqual(DEFAULT_SHORTCUTS)
  })

  it('uses what the user chose', () => {
    expect(resolveShortcuts({ bold: 'Ctrl+Alt+J' }).bold).toBe('Ctrl+Alt+J')
    expect(resolveShortcuts({ bold: 'Ctrl+Alt+J' }).italic).toBe('Ctrl+I')
  })

  it('ignores empty values and actions that do not exist', () => {
    const resolved = resolveShortcuts({ bold: '', nothing: 'Ctrl+J' })
    expect(resolved.bold).toBe('Ctrl+B')
    expect(Object.keys(resolved)).not.toContain('nothing')
  })
})
