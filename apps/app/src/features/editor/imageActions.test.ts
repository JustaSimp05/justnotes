import { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { describe, expect, it } from 'vitest'
import { insertImage } from './imageActions'
import { NoteImageNode } from './imageExtension'

function makeEditor(content = '<p>Hello</p>') {
  return new Editor({ extensions: [StarterKit, NoteImageNode], content })
}

describe('insertImage', () => {
  it('puts the picture in its own block and keeps only its id', () => {
    const editor = makeEditor()
    editor.commands.focus('end')
    expect(insertImage(editor, 'abc')).toBe(true)
    const blocks = editor.getJSON().content ?? []
    expect(blocks.map((block) => block.type)).toContain('image')
    expect(blocks.find((block) => block.type === 'image')).toEqual({
      type: 'image',
      attrs: { imageId: 'abc' },
    })
    expect(blocks[0]).toMatchObject({ type: 'paragraph' })
    editor.destroy()
  })

  it('can be undone', () => {
    const editor = makeEditor()
    editor.commands.focus('end')
    insertImage(editor, 'abc')
    editor.commands.undo()
    expect((editor.getJSON().content ?? []).map((block) => block.type)).toEqual(['paragraph'])
    editor.destroy()
  })

  it('reads a picture back from its HTML, with the id', () => {
    const editor = makeEditor('<p>Hi</p><img data-image-id="xyz">')
    expect(editor.getJSON().content?.at(-1)).toEqual({ type: 'image', attrs: { imageId: 'xyz' } })
    expect(editor.getHTML()).toContain('data-image-id="xyz"')
    editor.destroy()
  })
})
