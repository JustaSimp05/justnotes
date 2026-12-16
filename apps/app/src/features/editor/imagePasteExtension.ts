import type { Node } from '@tiptap/pm/model'
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state'
import { Extension } from '@tiptap/react'
import { imageFilesOf, shouldPasteImages } from './imageFiles'

// A cursor in the text closest to this position. Never a picture selected as an object: the
// pictures that arrive would replace it.
export function textCursorNear(doc: Node, pos: number): Selection | null {
  const $pos = doc.resolve(Math.min(Math.max(pos, 0), doc.content.size))
  return Selection.findFrom($pos, 1, true) ?? Selection.findFrom($pos, -1, true)
}

// Lets the user paste pictures (Ctrl+V, or "Paste" on a phone) and drop picture files on the
// note. The extension only finds the pictures: what to do with them is up to `onFiles`.
export const ImagePaste = Extension.create<{ onFiles: (files: File[]) => void }>({
  name: 'imagePaste',
  // Before the other paste handlers, so a picture is never read as something else.
  priority: 1100,

  addOptions() {
    return { onFiles: () => {} }
  },

  addProseMirrorPlugins() {
    const onFiles = (files: File[]) => this.options.onFiles(files)
    return [
      new Plugin({
        key: new PluginKey('imagePaste'),
        props: {
          handlePaste(_view, event) {
            if (!shouldPasteImages(event.clipboardData)) return false
            event.preventDefault()
            onFiles(imageFilesOf(event.clipboardData))
            return true
          },
          // The drop is read from the event itself: the editor gives up before calling its own
          // handler when it cannot find the place (for example in the margin), and then the
          // browser would open the file instead of keeping it in the note.
          handleDOMEvents: {
            drop(view, event) {
              const files = imageFilesOf(event.dataTransfer)
              if (files.length === 0) return false
              event.preventDefault()
              // The pictures go where they were dropped.
              try {
                const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
                if (at) {
                  const selection = textCursorNear(view.state.doc, at.pos)
                  if (selection) view.dispatch(view.state.tr.setSelection(selection))
                }
              } catch {
                // The place cannot be found: the pictures go where the cursor is.
              }
              onFiles(files)
              return true
            },
          },
        },
      }),
    ]
  },
})
