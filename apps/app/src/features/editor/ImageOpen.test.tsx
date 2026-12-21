import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import userEvent from '@testing-library/user-event'
import { EditorContent, useEditor } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toolbarLabels } from '../../test/toolbarLabels'
import { addImage } from '../images/operations'
import { db } from '../notes/db'
import { NoteImageNode } from './imageExtension'

// jsdom has no pointer events.
class FakePointerEvent extends MouseEvent {}
Object.assign(window, { PointerEvent: FakePointerEvent })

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

async function setup(width: number | null = null) {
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
          { type: 'image', attrs: { imageId: image.id, width } },
          { type: 'paragraph' },
        ],
      }}
    />,
  )
  await screen.findByRole('img', { name: 'Picture' })
  return image
}

beforeEach(async () => {
  await db.images.clear()
  URL.createObjectURL = vi.fn(() => 'blob:picture')
  URL.revokeObjectURL = vi.fn()
  vi.restoreAllMocks()
})

describe('opening a picture', () => {
  it('opens it big when the user taps it, and closes it again', async () => {
    await setup()
    await userEvent.click(screen.getByRole('img', { name: 'Picture' }))
    expect(await screen.findByRole('dialog', { name: 'Picture' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Picture' })).not.toBeInTheDocument()
  })

  it('opens it with the keyboard', async () => {
    await setup()
    screen.getByRole('img', { name: 'Picture' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('dialog', { name: 'Picture' })).toBeInTheDocument()
  })

  it('does not change the note by opening a picture', async () => {
    await setup()
    const before = JSON.stringify(editor?.getJSON())
    await userEvent.click(screen.getByRole('img', { name: 'Picture' }))
    await screen.findByRole('dialog', { name: 'Picture' })
    await userEvent.keyboard('{Escape}')
    expect(JSON.stringify(editor?.getJSON())).toBe(before)
  })

  it('has a button with the options of the picture that shows its size buttons', async () => {
    await setup()
    expect(screen.queryByRole('group', { name: 'Image size' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Image options' }))
    expect(await screen.findByRole('group', { name: 'Image size' })).toBeInTheDocument()
    // Once its options are shown, the button is not needed.
    expect(screen.queryByRole('button', { name: 'Image options' })).not.toBeInTheDocument()
  })
})
