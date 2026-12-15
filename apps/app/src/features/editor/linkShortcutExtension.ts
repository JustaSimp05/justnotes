import { Extension } from '@tiptap/react'
import type { Editor } from '@tiptap/react'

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
