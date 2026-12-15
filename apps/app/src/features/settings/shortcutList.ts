import { EDITOR_ACTIONS } from '../editor/editorActions'
import type { EditorActionId } from '../editor/editorActions'
import { LINK_SHORTCUT } from '../editor/linkShortcutExtension'

// Actions with a shortcut that are not buttons of the formatting toolbar.
export type ExtraShortcutId = 'link'

export type ShortcutId = EditorActionId | ExtraShortcutId

export type ShortcutEntry = {
  id: ShortcutId
  // The keys to press, for example ['Ctrl', 'Shift', 'S'].
  keys: string[]
}

export function splitShortcut(shortcut: string): string[] {
  return shortcut.split('+')
}

// Every action that has a keyboard shortcut, in the order of the toolbar.
// The editor actions come from the registry of the editor, so a new one shows up here by itself.
export function listShortcuts(): ShortcutEntry[] {
  const entries: ShortcutEntry[] = []
  for (const action of EDITOR_ACTIONS) {
    if (action.shortcut) entries.push({ id: action.id, keys: splitShortcut(action.shortcut) })
  }
  entries.push({ id: 'link', keys: splitShortcut(LINK_SHORTCUT) })
  return entries
}
