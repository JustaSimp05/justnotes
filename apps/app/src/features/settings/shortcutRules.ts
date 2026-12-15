import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_IDS,
  canonicalShortcut,
  sameShortcut,
} from '../editor/shortcuts'
import type { ShortcutId, ShortcutMap } from '../editor/shortcuts'

// Copy, paste, cut, select all, undo and plain paste work everywhere: no action can take them.
export const RESERVED_SHORTCUTS = ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+A', 'Ctrl+Z', 'Ctrl+Shift+V']

export type ShortcutCheck =
  | { ok: true }
  | { ok: false; reason: 'needsModifier' | 'reserved' }
  | { ok: false; reason: 'conflict'; with: ShortcutId }

// A key alone would be typed into the note, so the shortcut needs Ctrl or Alt.
// Tab is the exception, because it already moves list items.
function hasModifier(shortcut: string): boolean {
  const parts = canonicalShortcut(shortcut).split('+')
  return parts.includes('Ctrl') || parts.includes('Alt') || parts[parts.length - 1] === 'Tab'
}

// Checks if an action can take a shortcut. "shortcuts" are the ones the actions have now.
export function checkShortcut(
  id: ShortcutId,
  shortcut: string,
  shortcuts: ShortcutMap,
): ShortcutCheck {
  if (!hasModifier(shortcut)) return { ok: false, reason: 'needsModifier' }

  // An action may always go back to its own shortcut, even a reserved one (undo has Ctrl+Z).
  const original = DEFAULT_SHORTCUTS[id]
  const isOwnDefault = original !== undefined && sameShortcut(original, shortcut)
  if (!isOwnDefault && RESERVED_SHORTCUTS.some((reserved) => sameShortcut(reserved, shortcut))) {
    return { ok: false, reason: 'reserved' }
  }

  for (const other of SHORTCUT_IDS) {
    const taken = shortcuts[other]
    if (other !== id && taken !== undefined && sameShortcut(taken, shortcut)) {
      return { ok: false, reason: 'conflict', with: other }
    }
  }
  return { ok: true }
}
