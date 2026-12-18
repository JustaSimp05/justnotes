import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { strFromU8 } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { ExportNoteButton } from './ExportNoteButton'

const labels = {
  button: 'Export to Markdown',
  working: 'Exporting…',
  done: 'Note exported',
  failed: 'The note could not be exported.',
}

beforeEach(async () => {
  await db.notes.clear()
  await db.images.clear()
})

describe('ExportNoteButton', () => {
  it('saves the note as a markdown file and says so', async () => {
    const note = await addNote({ title: 'Plan', content: 'Do it' })
    const save = vi.fn(async () => true)
    render(<ExportNoteButton noteId={note.id} labels={labels} save={save} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export to Markdown' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Note exported')
    expect(save).toHaveBeenCalledTimes(1)
    const [fileName, bytes, mimeType] = save.mock.calls[0] as unknown as [
      string,
      Uint8Array,
      string,
    ]
    expect(fileName).toBe('Plan.md')
    expect(mimeType).toBe('text/markdown')
    expect(strFromU8(bytes)).toBe('# Plan\n\nDo it\n')
  })

  it('says nothing when the user chooses not to save', async () => {
    const note = await addNote({ title: 'Plan' })
    const save = vi.fn(async () => false)
    render(<ExportNoteButton noteId={note.id} labels={labels} save={save} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export to Markdown' }))
    await vi.waitFor(() => expect(save).toHaveBeenCalled())
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Export to Markdown' })).toBeEnabled()
  })

  it('shows an error when the file cannot be saved, and lets the user try again', async () => {
    const note = await addNote({ title: 'Plan' })
    const save = vi
      .fn<() => Promise<boolean>>()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValueOnce(true)
    render(<ExportNoteButton noteId={note.id} labels={labels} save={save} />)
    const button = screen.getByRole('button', { name: 'Export to Markdown' })
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('The note could not be exported.')
    await userEvent.click(button)
    expect(await screen.findByRole('status')).toHaveTextContent('Note exported')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows an error when the note does not exist any more', async () => {
    const save = vi.fn(async () => true)
    render(<ExportNoteButton noteId="gone" labels={labels} save={save} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export to Markdown' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })
})
