import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { listNoteImages } from '../images/storage'
import { db } from '../notes/db'
import { RichTextEditor } from './RichTextEditor'

// The picture is "read" by this fake, because jsdom cannot decode pictures.
vi.mock('../images/browserDecoder', () => ({
  browserDecoder: async () => ({
    width: 50,
    height: 40,
    scale: async () => new Blob(['small'], { type: 'image/jpeg' }),
    close: () => {},
  }),
}))

beforeEach(async () => {
  await db.images.clear()
  URL.createObjectURL = vi.fn(() => 'blob:picture')
  URL.revokeObjectURL = vi.fn()
})

function renderEditor(noteId: string | null = 'note-1') {
  render(
    <RichTextEditor
      content=""
      onChange={vi.fn()}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
      noteId={noteId ?? undefined}
    />,
  )
  return screen.getByLabelText('Content')
}

const png = () => new File(['p'], 'screenshot.png', { type: 'image/png' })

function clipboard(files: File[], text = '') {
  return {
    files,
    items: [],
    types: text ? ['text/plain'] : ['Files'],
    getData: (type: string) => (type === 'text/plain' ? text : ''),
  }
}

describe('pasting pictures', () => {
  it('pastes a picture from the clipboard into the note and stores it', async () => {
    const editor = renderEditor()
    fireEvent.paste(editor, { clipboardData: clipboard([png()]) })
    expect(await screen.findByRole('img', { name: 'Picture' })).toHaveAttribute('width', '50')
    expect(await listNoteImages('note-1')).toHaveLength(1)
  })

  it('pastes several pictures at once, one after the other', async () => {
    const editor = renderEditor()
    fireEvent.paste(editor, { clipboardData: clipboard([png(), png()]) })
    await waitFor(() => expect(screen.getAllByRole('img', { name: 'Picture' })).toHaveLength(2))
  })

  it('pastes the picture that comes in the items of the clipboard only', async () => {
    const editor = renderEditor()
    const file = png()
    fireEvent.paste(editor, {
      clipboardData: {
        files: [],
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }],
        types: ['Files'],
        getData: () => '',
      },
    })
    expect(await screen.findByRole('img', { name: 'Picture' })).toBeInTheDocument()
  })

  it('pastes the text, not the picture, when both come together', async () => {
    const editor = renderEditor()
    fireEvent.paste(editor, { clipboardData: clipboard([png()], 'some cells') })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(screen.queryByRole('img', { name: 'Picture' })).not.toBeInTheDocument()
    expect(await db.images.count()).toBe(0)
  })

  it('does not take over the paste of a file that is not a picture', async () => {
    const editor = renderEditor()
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' })
    fireEvent.paste(editor, { clipboardData: clipboard([pdf]) })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(await db.images.count()).toBe(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('leaves pictures to the browser when the editor has no note', async () => {
    const editor = renderEditor(null)
    fireEvent.paste(editor, { clipboardData: clipboard([png()]) })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(await db.images.count()).toBe(0)
  })
})

describe('dropping pictures', () => {
  it('adds a picture file dropped on the note', async () => {
    const editor = renderEditor()
    fireEvent.drop(editor, { dataTransfer: { files: [png()], items: [], types: ['Files'] } })
    expect(await screen.findByRole('img', { name: 'Picture' })).toBeInTheDocument()
    expect(await listNoteImages('note-1')).toHaveLength(1)
  })

  it('does not take over a drop that is not a picture', async () => {
    const editor = renderEditor()
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' })
    fireEvent.drop(editor, { dataTransfer: { files: [pdf], items: [], types: ['Files'] } })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(await db.images.count()).toBe(0)
  })
})
