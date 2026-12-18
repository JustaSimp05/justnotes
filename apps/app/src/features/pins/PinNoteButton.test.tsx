import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { PinNoteButton } from './PinNoteButton'
import { listPins } from './storage'

const labels = { pin: 'Pin note', unpin: 'Unpin note' }

beforeEach(async () => {
  await db.notes.clear()
  await db.pins.clear()
})

describe('PinNoteButton', () => {
  it('pins the note and then offers to take the pin off', async () => {
    const note = await addNote({ title: 'A' })
    render(<PinNoteButton noteId={note.id} labels={labels} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Pin note' }))
    expect(await screen.findByRole('button', { name: 'Unpin note' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(await listPins()).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Unpin note' }))
    expect(await screen.findByRole('button', { name: 'Pin note' })).toBeInTheDocument()
    expect(await listPins()).toEqual([])
  })
})
