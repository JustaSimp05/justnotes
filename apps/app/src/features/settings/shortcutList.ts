import { EDITOR_ACTIONS } from '../editor/editorActions'
import { DEFAULT_SHORTCUTS, resolveShortcuts } from '../editor/shortcuts'
import type { ShortcutId, ShortcutOverrides } from '../editor/shortcuts'

export type { ShortcutId }

export type ShortcutEntry = {
  id: ShortcutId
  // The keys to press, for example ['Ctrl', 'Shift', 'S'].
  keys: string[]
  // The user changed it: it is not the default shortcut of the action.
  changed: boolean
}

export function splitShortcut(shortcut: string): string[] {
  return shortcut.split('+')
}

// Every action that has a keyboard shortcut, in the order of the toolbar, with the shortcut it has
// now. The editor actions come from the registry of the editor, so a new one shows up by itself.
export function listShortcuts(overrides: ShortcutOverrides = {}): ShortcutEntry[] {
  const current = resolveShortcuts(overrides)
  const ids: ShortcutId[] = [
    ...EDITOR_ACTIONS.filter((action) => DEFAULT_SHORTCUTS[action.id] !== undefined).map(
      (action) => action.id,
    ),
    'link',
    'find',
  ]
  return ids.flatMap((id) => {
    const shortcut = current[id]
    if (shortcut === undefined) return []
    return [{ id, keys: splitShortcut(shortcut), changed: shortcut !== DEFAULT_SHORTCUTS[id] }]
  })
}
