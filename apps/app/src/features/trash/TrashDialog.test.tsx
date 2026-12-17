import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { trashLabels } from '../../test/trashLabels'
import { createNote, markNoteDeleted } from '../notes/note'
import type { Note } from '../notes/types'
import { TrashDialog } from './TrashDialog'

function deleted(title: string, id: string, deletedAt: number, folderId: string | null = null) {
  return markNoteDeleted(createNote({ title, folderId }, 1000, id), deletedAt)
}

function setup(notes: Note[] | undefined, hidden: string[] = [], open = true) {
  const onClose = vi.fn()
  const onRestore = vi.fn()
  render(
    <TrashDialog
      open={open}
      onClose={onClose}
      notes={notes}
      hiddenFolderIds={new Set(hidden)}
      labels={trashLabels}
      language="en"
      onRestore={onRestore}
    />,
  )
  return { onClose, onRestore, user: userEvent.setup() }
}

describe('TrashDialog', () => {
  it('says the trash is empty', () => {
    setup([])
    const dialog = screen.getByRole('dialog', { name: trashLabels.title })
    expect(within(dialog).getByRole('status')).toHaveTextContent(trashLabels.empty)
    expect(within(dialog).queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows nothing but the hint while the notes load', () => {
    setup(undefined)
    expect(screen.getByText(trashLabels.hint)).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('lists the deleted notes with the day they were deleted', () => {
    setup([deleted('Ideas', 'a', Date.UTC(2026, 11, 16, 12, 0)), deleted('Plans', 'b', 5000)])
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Ideas')).toBeInTheDocument()
    expect(screen.getByText('Plans')).toBeInTheDocument()
    expect(screen.getAllByText(/^Deleted [A-Z][a-z]{2} \d/)).toHaveLength(2)
  })

  it('names a note that has no title', () => {
    setup([deleted('   ', 'a', 3000)])
    expect(screen.getByText(trashLabels.untitled)).toBeInTheDocument()
  })

  it('hides the title of a note that is in a locked folder', () => {
    setup(
      [deleted('Diary', 'a', 3000, 'secret'), deleted('Shopping', 'b', 2000, 'open')],
      ['secret'],
    )
    expect(screen.queryByText('Diary')).not.toBeInTheDocument()
    expect(screen.getByText(trashLabels.lockedNote)).toBeInTheDocument()
    expect(screen.getByText('Shopping')).toBeInTheDocument()
  })

  it('restores the note of the button that is pressed, and says which one it is', async () => {
    const { user, onRestore } = setup([deleted('Ideas', 'a', 3000), deleted('Plans', 'b', 2000)])
    const buttons = screen.getAllByRole('button', { name: trashLabels.restore })
    expect(buttons[1]).toHaveAccessibleDescription('Plans')
    await user.click(buttons[1] as HTMLElement)
    expect(onRestore).toHaveBeenCalledExactlyOnceWith('b')
  })

  it('closes with the button', async () => {
    const { user, onClose } = setup([])
    await user.click(screen.getByRole('button', { name: trashLabels.close }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows nothing while it is closed', () => {
    setup([deleted('Ideas', 'a', 3000)], [], false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
