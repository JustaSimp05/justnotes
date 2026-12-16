import type { Editor } from '@tiptap/react'

// Puts the picture with this id in its own block at the cursor.
export function insertImage(editor: Editor, imageId: string): boolean {
  return editor.chain().focus().insertContent({ type: 'image', attrs: { imageId } }).run()
}
