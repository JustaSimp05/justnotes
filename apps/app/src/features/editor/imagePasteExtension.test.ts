import { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { NoteImageNode } from './imageExtension'
import { textCursorNear } from './imagePasteExtension'

function makeEditor(content: string) {
  return new Editor({ extensions: [StarterKit, NoteImageNode], content })
}

describe('textCursorNear', () => {
  it('puts the cursor in the text, never on a picture, even right before one', () => {
    const editor = makeEditor('<img data-image-id="a"><p>Hello</p>')
    const doc = editor.state.doc
    for (let pos = 0; pos <= doc.content.size; pos += 1) {
      const selection = textCursorNear(doc, pos)
      expect(selection).toBeInstanceOf(TextSelection)
      expect(selection).not.toBeInstanceOf(NodeSelection)
    }
    editor.destroy()
  })

  it('finds the text before when there is none after', () => {
    const editor = makeEditor('<p>Hello</p><img data-image-id="a">')
    const selection = textCursorNear(editor.state.doc, editor.state.doc.content.size)
    expect(selection).toBeInstanceOf(TextSelection)
    editor.destroy()
  })

  it('gives nothing when there is no text at all', () => {
    const editor = makeEditor('<img data-image-id="a">')
    expect(textCursorNear(editor.state.doc, 0)).toBeNull()
    editor.destroy()
  })

  it('keeps a position that is already in the text', () => {
    const editor = makeEditor('<p>Hello</p>')
    expect(textCursorNear(editor.state.doc, 3)?.from).toBe(3)
    editor.destroy()
  })
})
