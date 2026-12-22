import type { Editor } from '@tiptap/react'
import { EDITOR_ACTIONS } from './editorActions'
import type { EditorActionId } from './editorActions'
import { LINK_SHORTCUT } from './linkShortcutExtension'

// Every action that can have a keyboard shortcut: the buttons of the toolbar, and the link.
export type ExtraShortcutId = 'link' | 'find'

export const FIND_SHORTCUT = 'Ctrl+F'
export type ShortcutId = EditorActionId | ExtraShortcutId

// The shortcuts of each action, as the user reads them (for example "Ctrl+Shift+S").
export type ShortcutMap = Partial<Record<ShortcutId, string>>

// What the user changed: only the actions that have a shortcut of their own.
export type ShortcutOverrides = Partial<Record<string, string>>

export const DEFAULT_SHORTCUTS: ShortcutMap = (() => {
  const defaults: ShortcutMap = {}
  for (const action of EDITOR_ACTIONS) {
    if (action.shortcut) defaults[action.id] = action.shortcut
  }
  defaults.link = LINK_SHORTCUT
  defaults.find = FIND_SHORTCUT
  return defaults
})()

export const SHORTCUT_IDS = Object.keys(DEFAULT_SHORTCUTS) as ShortcutId[]

const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift']

// One way to write each shortcut, so two writings of the same keys compare as equal.
export function canonicalShortcut(shortcut: string): string {
  const parts = shortcut.split('+').map((part) => part.trim())
  const key = parts.pop() ?? ''
  const modifiers = new Set(parts.map((part) => part.toLowerCase()))
  const ordered = MODIFIER_ORDER.filter((modifier) => modifiers.has(modifier.toLowerCase()))
  return [...ordered, key.length === 1 ? key.toUpperCase() : key].join('+')
}

export function sameShortcut(a: string, b: string): boolean {
  return canonicalShortcut(a) === canonicalShortcut(b)
}

type KeyEventLike = Pick<
  KeyboardEvent,
  'code' | 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>

const NAMED_KEYS = [
  'Tab',
  'Enter',
  'Escape',
  'Backspace',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]

function mainKey(event: KeyEventLike): string | null {
  const letter = /^Key([A-Z])$/.exec(event.code)
  if (letter) return letter[1]
  const digit = /^Digit(\d)$/.exec(event.code)
  if (digit) return digit[1]
  if (NAMED_KEYS.includes(event.key) || /^F\d{1,2}$/.test(event.key)) return event.key
  // Punctuation. With Alt the key is often a different symbol, so it is not used.
  if (event.key.length === 1 && !event.altKey && event.key !== ' ') return event.key
  return null
}

// The shortcut that a key press makes, or null while only modifiers (Ctrl, Shift...) are down.
// Cmd on a Mac counts as Ctrl, like the editor does.
export function shortcutFromEvent(event: KeyEventLike): string | null {
  const key = mainKey(event)
  if (key === null) return null
  const modifiers: string[] = []
  if (event.ctrlKey || event.metaKey) modifiers.push('Ctrl')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')
  return canonicalShortcut([...modifiers, key].join('+'))
}

// The shortcut of each action: the one the user chose, or the default.
export function resolveShortcuts(overrides: ShortcutOverrides = {}): ShortcutMap {
  const resolved: ShortcutMap = { ...DEFAULT_SHORTCUTS }
  for (const id of SHORTCUT_IDS) {
    const custom = overrides[id]
    if (typeof custom === 'string' && custom !== '') resolved[id] = custom
  }
  return resolved
}

function isChanged(id: ShortcutId, shortcuts: ShortcutMap): boolean {
  const current = shortcuts[id]
  const original = DEFAULT_SHORTCUTS[id]
  return current !== undefined && original !== undefined && !sameShortcut(current, original)
}

// Runs the action whose shortcut the user changed, and keeps the old shortcut of a changed action
// from doing anything. The shortcuts that were not changed are still handled by the editor itself.
// Returns true when the key press was used.
export function handleShortcutKey(
  editor: Editor,
  event: KeyEventLike,
  shortcuts: ShortcutMap,
  onLink: (editor: Editor) => void,
): boolean {
  const pressed = shortcutFromEvent(event)
  if (pressed === null) return false

  for (const id of SHORTCUT_IDS) {
    const shortcut = shortcuts[id]
    if (!isChanged(id, shortcuts) || shortcut === undefined || !sameShortcut(shortcut, pressed)) {
      continue
    }
    if (id === 'link') {
      onLink(editor)
      return true
    }
    const action = EDITOR_ACTIONS.find((candidate) => candidate.id === id)
    return action ? action.command(editor.chain().focus(), editor).run() : false
  }

  // The old shortcut of an action that now has another one: it does nothing any more.
  return SHORTCUT_IDS.some((id) => {
    const original = DEFAULT_SHORTCUTS[id]
    return isChanged(id, shortcuts) && original !== undefined && sameShortcut(original, pressed)
  })
}
