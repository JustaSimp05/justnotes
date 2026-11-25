import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { addNote, deleteNote, editNote } from './operations'
import { useNotes } from './useNotes'

function Titles() {
  const notes = useNotes()
  if (!notes) return <p>Loading</p>
  return (
    <ul>
      {notes.map((note) => (
        <li key={note.id}>{note.title}</li>
      ))}
    </ul>
  )
}

beforeEach(async () => {
  await db.notes.clear()
})

describe('useNotes', () => {
  it('shows the stored notes', async () => {
    await addNote({ title: 'Ideas' })
    render(<Titles />)
    expect(await screen.findByText('Ideas')).toBeInTheDocument()
  })

  it('updates by itself when a note is added', async () => {
    render(<Titles />)
    await screen.findByRole('list')
    await addNote({ title: 'Ideas' })
    expect(await screen.findByText('Ideas')).toBeInTheDocument()
  })

  it('updates by itself when a note is edited', async () => {
    const note = await addNote({ title: 'Old' })
    render(<Titles />)
    await screen.findByText('Old')
    await editNote(note.id, { title: 'New' })
    expect(await screen.findByText('New')).toBeInTheDocument()
    expect(screen.queryByText('Old')).not.toBeInTheDocument()
  })

  it('removes a deleted note by itself', async () => {
    const note = await addNote({ title: 'Ideas' })
    render(<Titles />)
    await screen.findByText('Ideas')
    await deleteNote(note.id)
    await waitFor(() => expect(screen.queryByText('Ideas')).not.toBeInTheDocument())
  })
})
