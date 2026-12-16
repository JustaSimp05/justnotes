import { Extension } from '@tiptap/react'
import type { Editor } from '@tiptap/react'

// The shortcut as the user reads it (the editor itself listens for Mod-k: Ctrl, or Cmd on Mac).
export const LINK_SHORTCUT = 'Ctrl+K'

// Ctrl+K (Cmd+K on Mac) opens the link dialog, like in most editors.
export const LinkShortcut = Extension.create<{ onOpen: (editor: Editor) => void }>({
  name: 'linkShortcut',

  addOptions() {
    return { onOpen: () => {} }
  },

  addKeyboardShortcuts() {
    return {
      'Mod-k': () => {
        this.options.onOpen(this.editor)
        return true
      },
    }
  },
})
