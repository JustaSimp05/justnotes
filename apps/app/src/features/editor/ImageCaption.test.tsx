import 'fake-indexeddb/auto'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditorContent, useEditor } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toolbarLabels } from '../../test/toolbarLabels'
import { addImage } from '../images/operations'
import { db } from '../notes/db'
import { NoteImageNode } from './imageExtension'

let editor: Editor | null = null

function Harness({ content }: { content: object }) {
  const instance = useEditor({
    extensions: [StarterKit, NoteImageNode.configure({ labels: toolbarLabels.image })],
    content,
  })
  useEffect(() => {
    editor = instance
  }, [instance])
  return <EditorContent editor={instance} />
}

async function setup(caption?: string) {
  const image = await addImage({
    noteId: 'n',
    blob: new Blob(['x'], { type: 'image/png' }),
    width: 200,
    height: 100,
  })
  render(
    <Harness
      content={{
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] },
          {
            type: 'image',
            attrs: { imageId: image.id, ...(caption === undefined ? {} : { caption }) },
          },
          { type: 'paragraph' },
        ],
      }}
    />,
  )
  await screen.findByRole('img', { name: 'Picture' })
}

function imageNode() {
  return editor?.getJSON().content?.find((block) => block.type === 'image')
}

function select() {
  const position = editor!.state.doc.content.child(0).nodeSize
  act(() => {
    editor!.commands.setNodeSelection(position)
  })
}

beforeEach(async () => {
  await db.images.clear()
  URL.createObjectURL = vi.fn(() => 'blob:picture')
  URL.revokeObjectURL = vi.fn()
})

describe('caption', () => {
  it('is empty and shows no field until the user asks for one', async () => {
    await setup()
    expect(imageNode()?.attrs?.caption).toBe('')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).not.toBeInTheDocument()
  })

  it('has a button in the bar of a selected picture that opens the field with the focus in it', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    const button = await screen.findByRole('button', { name: 'Caption' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await user.click(button)
    const field = await screen.findByRole('textbox', { name: 'Caption' })
    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('placeholder', 'Write a caption…')
    expect(screen.getByRole('button', { name: 'Caption' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('is saved when the field is left, as plain text', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: 'Caption' }))
    // Extra spaces are tidied up.
    await user.keyboard('The  beach   at noon{Tab}')
    expect(imageNode()?.attrs?.caption).toBe('The beach at noon')
  })

  it('is saved with Enter', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: 'Caption' }))
    await user.keyboard('Sunset{Enter}')
    expect(imageNode()?.attrs?.caption).toBe('Sunset')
    expect(screen.getByRole('textbox', { name: 'Caption' })).not.toHaveFocus()
  })

  it('is not changed in the note while it is being written', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: 'Caption' }))
    await user.keyboard('abc')
    expect(imageNode()?.attrs?.caption).toBe('')
    expect(screen.getByRole('textbox', { name: 'Caption' })).toHaveValue('abc')
  })

  it('is shown under a picture that already has one, with no selection', async () => {
    await setup('Mountains')
    expect(screen.getByRole('textbox', { name: 'Caption' })).toHaveValue('Mountains')
  })

  it('goes away when it is left empty', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: 'Caption' }))
    await user.keyboard('{Tab}')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).not.toBeInTheDocument()
    expect(imageNode()?.attrs?.caption).toBe('')
  })

  it('can be emptied to remove it', async () => {
    const user = userEvent.setup()
    await setup('Old')
    const field = screen.getByRole('textbox', { name: 'Caption' })
    await user.clear(field)
    await user.keyboard('{Enter}')
    expect(imageNode()?.attrs?.caption).toBe('')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).not.toBeInTheDocument()
  })

  it('is changed in one step of undo', async () => {
    const user = userEvent.setup()
    await setup('Old')
    const field = screen.getByRole('textbox', { name: 'Caption' })
    await user.clear(field)
    await user.type(field, 'New{Enter}')
    expect(imageNode()?.attrs?.caption).toBe('New')
    act(() => {
      editor!.commands.undo()
    })
    expect(imageNode()?.attrs?.caption).toBe('Old')
    expect(await screen.findByRole('textbox', { name: 'Caption' })).toHaveValue('Old')
  })

  it('does not trigger the keys of the picture while it is written', async () => {
    const user = userEvent.setup()
    await setup('x')
    const field = screen.getByRole('textbox', { name: 'Caption' })
    await user.click(field)
    await user.keyboard('+-=')
    expect(field).toHaveValue('x+-=')
    expect(imageNode()?.attrs?.width).toBeNull()
  })

  it('is kept in the document and read back from HTML', async () => {
    await setup('A "quoted" caption')
    expect(editor!.getHTML()).toContain('data-caption=')
    act(() => {
      editor!.commands.setContent('<img data-image-id="x" data-caption="From HTML">')
    })
    expect(imageNode()?.attrs?.caption).toBe('From HTML')
    act(() => {
      editor!.commands.setContent('<img data-image-id="x">')
    })
    expect(imageNode()?.attrs?.caption).toBe('')
  })
})
