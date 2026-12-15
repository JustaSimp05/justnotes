import { describe, expect, it } from 'vitest'
import { DEFAULT_SHORTCUTS, resolveShortcuts } from '../editor/shortcuts'
import { checkShortcut } from './shortcutRules'

const current = resolveShortcuts()

describe('checkShortcut', () => {
  it('accepts a free combination', () => {
    expect(checkShortcut('bold', 'Ctrl+Alt+J', current)).toEqual({ ok: true })
  })

  it.each(['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+A', 'Ctrl+Z', 'ctrl+shift+v'])(
    'does not accept %s, which is reserved',
    (shortcut) => {
      expect(checkShortcut('bold', shortcut, current)).toEqual({ ok: false, reason: 'reserved' })
    },
  )

  it('lets undo keep its own reserved shortcut', () => {
    expect(checkShortcut('undo', 'Ctrl+Z', current)).toEqual({ ok: true })
  })

  it('does not accept a key that would be typed into the note', () => {
    expect(checkShortcut('bold', 'J', current)).toEqual({ ok: false, reason: 'needsModifier' })
    expect(checkShortcut('bold', 'Shift+J', current)).toEqual({
      ok: false,
      reason: 'needsModifier',
    })
  })

  it('accepts Tab with no other modifier', () => {
    const free = { ...current, indent: undefined, outdent: undefined }
    expect(checkShortcut('bold', 'Shift+Tab', free)).toEqual({ ok: true })
  })

  it('tells which action already has the combination', () => {
    expect(checkShortcut('bold', 'Ctrl+I', current)).toEqual({
      ok: false,
      reason: 'conflict',
      with: 'italic',
    })
    // The link shortcut counts too.
    expect(checkShortcut('bold', 'Ctrl+K', current)).toEqual({
      ok: false,
      reason: 'conflict',
      with: 'link',
    })
  })

  it('looks at the shortcuts as they are now, not at the defaults', () => {
    const moved = resolveShortcuts({ italic: 'Ctrl+Alt+J' })
    // Ctrl+I is free now, and Ctrl+Alt+J is taken.
    expect(checkShortcut('bold', 'Ctrl+I', moved)).toEqual({ ok: true })
    expect(checkShortcut('bold', 'Ctrl+Alt+J', moved)).toMatchObject({ reason: 'conflict' })
  })

  it('lets an action keep the shortcut it already has', () => {
    expect(checkShortcut('bold', DEFAULT_SHORTCUTS.bold ?? '', current)).toEqual({ ok: true })
  })
})
