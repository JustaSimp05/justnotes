import type { Editor } from '@tiptap/react'

// What the link dialog needs to know about the place where the cursor is.
export type LinkEdit = {
  // The address of the link the cursor is in, or empty.
  href: string
  // There is text selected, so the link is made on it.
  hasSelection: boolean
  // The cursor is in a link that already exists.
  editing: boolean
}

export function readLink(editor: Editor): LinkEdit {
  const editing = editor.isActive('link')
  return {
    href: editing ? String(editor.getAttributes('link').href ?? '') : '',
    hasSelection: !editor.state.selection.empty,
    editing,
  }
}

// Makes the link: changes the one under the cursor, links the selected text, or writes
// the text of a new link (the address itself when there is no text).
export function applyLink(editor: Editor, edit: LinkEdit, href: string, text: string): void {
  const chain = editor.chain().focus()
  if (edit.editing) {
    chain.extendMarkRange('link').setLink({ href }).run()
  } else if (edit.hasSelection) {
    chain.setLink({ href }).run()
  } else {
    const label = text.trim() === '' ? href : text.trim()
    chain
      .insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] })
      .run()
  }
}

export function removeLink(editor: Editor): void {
  editor.chain().focus().extendMarkRange('link').unsetLink().run()
}
