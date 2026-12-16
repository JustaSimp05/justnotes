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
      attrs: { imageId: 'abc', caption: '', width: null },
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
    expect(editor.getJSON().content?.at(-1)).toEqual({
      type: 'image',
      attrs: { imageId: 'xyz', caption: '', width: null },
    })
    expect(editor.getHTML()).toContain('data-image-id="xyz"')
    editor.destroy()
  })
})

describe('insertImage keeps the cursor after the picture', () => {
  it('leaves an empty paragraph to write in when the picture is the last block', () => {
    const editor = makeEditor('<p>Hello</p>')
    editor.commands.focus('end')
    insertImage(editor, 'abc')
    const blocks = editor.getJSON().content ?? []
    expect(blocks.map((block) => block.type)).toEqual(['paragraph', 'image', 'paragraph'])
    editor.destroy()
  })

  it('puts a second picture after the first one, not over it', () => {
    const editor = makeEditor('<p>Hello</p>')
    editor.commands.focus('end')
    insertImage(editor, 'one')
    insertImage(editor, 'two')
    const images = (editor.getJSON().content ?? []).filter((block) => block.type === 'image')
    expect(images.map((block) => block.attrs?.imageId)).toEqual(['one', 'two'])
    editor.destroy()
  })

  it('types after the picture', () => {
    const editor = makeEditor('<p>Hello</p>')
    editor.commands.focus('end')
    insertImage(editor, 'abc')
    editor.commands.insertContent('after')
    const blocks = editor.getJSON().content ?? []
    expect(blocks.at(-1)).toMatchObject({ type: 'paragraph' })
    expect(JSON.stringify(blocks.at(-1))).toContain('after')
    editor.destroy()
  })

  it('does not add a paragraph when one already follows', () => {
    const editor = makeEditor('<p>Start</p><p>End</p>')
    editor.commands.setTextSelection(6)
    insertImage(editor, 'abc')
    const blocks = editor.getJSON().content ?? []
    expect(blocks.map((block) => block.type)).toEqual(['paragraph', 'image', 'paragraph'])
    editor.destroy()
  })
})
