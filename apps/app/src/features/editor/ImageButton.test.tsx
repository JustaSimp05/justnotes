import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { listNoteImages } from '../images/storage'
import { db } from '../notes/db'
import { RichTextEditor } from './RichTextEditor'

// The picture is "read" by this fake, because jsdom cannot decode pictures.
vi.mock('../images/browserDecoder', () => ({
  browserDecoder: async () => ({
    width: 64,
    height: 32,
    scale: async () => new Blob(['small'], { type: 'image/jpeg' }),
    close: () => {},
  }),
}))

beforeEach(async () => {
  await db.images.clear()
  URL.createObjectURL = vi.fn(() => 'blob:picture')
  URL.revokeObjectURL = vi.fn()
})

function renderEditor(noteId: string | null = 'note-1', onChange = vi.fn()) {
  render(
    <RichTextEditor
      content=""
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
      noteId={noteId ?? undefined}
    />,
  )
  return { onChange, input: () => document.querySelector<HTMLInputElement>('input[type="file"]')! }
}

describe('image button', () => {
  it('is in the toolbar with its name as tooltip', () => {
    renderEditor()
    const button = screen.getByRole('button', { name: 'Insert image' })
    expect(button).toHaveAttribute('title', 'Insert image')
  })

  it('is not there when the editor does not know its note', () => {
    renderEditor(null)
    expect(screen.queryByRole('button', { name: 'Insert image' })).not.toBeInTheDocument()
  })

  it('opens a picker for pictures, several at a time', () => {
    const { input } = renderEditor()
    expect(input()).toHaveAttribute('accept', 'image/*')
    expect(input()).toHaveAttribute('multiple')
  })

  it('stores a chosen picture for the note and puts it in the text', async () => {
    const user = userEvent.setup()
    const { input, onChange } = renderEditor('note-1')
    const file = new File(['p'], 'photo.png', { type: 'image/png' })
    await user.upload(input(), file)

    expect(await screen.findByRole('img', { name: 'Picture' })).toHaveAttribute('width', '64')
    const stored = await listNoteImages('note-1')
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ noteId: 'note-1', width: 64, height: 32 })
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(String(onChange.mock.calls.at(-1)?.[0])).toContain(stored[0].id)
  })

  it('adds every picture that was chosen', async () => {
    const user = userEvent.setup()
    const { input } = renderEditor('note-1')
    await user.upload(input(), [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.jpg', { type: 'image/jpeg' }),
    ])
    await waitFor(() => expect(screen.getAllByRole('img', { name: 'Picture' })).toHaveLength(2))
    expect(await listNoteImages('note-1')).toHaveLength(2)
  })

  it('says so when the file is not a picture, and stores nothing', async () => {
    const { input } = renderEditor('note-1')
    // The picker would not offer it, but a file can still arrive by other ways.
    const file = new File(['t'], 'notes.txt', { type: 'text/plain' })
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(input(), file)
    expect(await screen.findByRole('alert')).toHaveTextContent('That file is not an image')
    expect(screen.queryByRole('img', { name: 'Picture' })).not.toBeInTheDocument()
    expect(await db.images.count()).toBe(0)
  })

  it('clears the message with the next picture that works', async () => {
    const { input } = renderEditor('note-1')
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(input(), new File(['t'], 'notes.txt', { type: 'text/plain' }))
    await screen.findByRole('alert')
    await user.upload(input(), new File(['p'], 'photo.png', { type: 'image/png' }))
    await screen.findByRole('img', { name: 'Picture' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
