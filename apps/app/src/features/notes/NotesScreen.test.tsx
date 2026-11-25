import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { NotesScreen } from './NotesScreen'
import type { NotesScreenLabels } from './NotesScreen'
import { addNote } from './operations'
import { getNote } from './storage'

const labels: NotesScreenLabels = {
  menu: 'Open menu',
  newNote: 'New note',
  untitled: 'Untitled',
  emptyList: 'No notes yet',
  noNoteSelected: 'Pick a note',
  title: 'Title',
  content: 'Content',
  deleteNote: 'Delete note',
  deleteTitle: 'Delete this note?',
  deleteMessage: 'The note will leave your list.',
  confirmDelete: 'Delete',
  cancel: 'Cancel',
}

beforeEach(async () => {
  await db.notes.clear()
})

describe('NotesScreen', () => {
  it('shows the empty messages when there are no notes', async () => {
    render(<NotesScreen labels={labels} />)
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    expect(screen.getByText('Pick a note')).toBeInTheDocument()
  })

  it('creates a note and opens it in the editor', async () => {
    const user = userEvent.setup()
    render(<NotesScreen labels={labels} />)
    await user.click(screen.getByRole('button', { name: 'New note' }))
    expect(await screen.findByLabelText('Title')).toHaveValue('')
    expect(await screen.findByRole('button', { name: /Untitled/ })).toBeInTheDocument()
  })

  it('opens an existing note when it is clicked in the list', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas', content: 'Buy milk' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Ideas')
    expect(screen.getByLabelText('Content')).toHaveValue('Buy milk')
  })

  it('saves the edits and shows them in the list', async () => {
    const user = userEvent.setup()
    const note = await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.type(await screen.findByLabelText('Title'), '!')
    await waitFor(async () => expect((await getNote(note.id))?.title).toBe('Ideas!'))
    expect(await screen.findByRole('button', { name: /Ideas!/ })).toBeInTheDocument()
  })

  it('deletes a note after the user confirms', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete note' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ideas/ })).not.toBeInTheDocument()
  })

  it('keeps the note when the user cancels the deletion', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete note' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this note?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: /Ideas/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Ideas')
  })

  it('closes the mobile menu when a note is chosen', async () => {
    const user = userEvent.setup()
    await addNote({ title: 'Ideas' })
    render(<NotesScreen labels={labels} />)
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    await user.click(await screen.findByRole('button', { name: /Ideas/ }))
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  })
})
