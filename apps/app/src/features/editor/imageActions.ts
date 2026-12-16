import { TextSelection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/react'

// Puts the picture with this id in its own block at the cursor, and leaves the cursor in the
// text after it, so the user can keep writing and another picture goes after this one, not
// over it. If nothing but a picture would follow, an empty paragraph is added to write in.
export function insertImage(editor: Editor, imageId: string): boolean {
  return editor
    .chain()
    .focus()
    .insertContent({ type: 'image', attrs: { imageId } })
    .command(({ tr, state, dispatch }) => {
      if (!dispatch) return true
      const end = tr.selection.to
      const next = tr.doc.resolve(end).nodeAfter
      if (!next || !next.isTextblock) tr.insert(end, state.schema.nodes.paragraph.create())
      tr.setSelection(TextSelection.near(tr.doc.resolve(end), 1))
      return true
    })
    .run()
}
