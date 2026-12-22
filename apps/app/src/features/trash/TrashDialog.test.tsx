import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { trashLabels } from '../../test/trashLabels'
import { createNote, markNoteDeleted } from '../notes/note'
import type { Note } from '../notes/types'
import { TrashDialog } from './TrashDialog'

// The trash is looked at on this day.
const NOW = Date.UTC(2026, 11, 20, 12, 0)
const DAY = 24 * 60 * 60 * 1000

function deleted(title: string, id: string, deletedAt: number, folderId: string | null = null) {
  return markNoteDeleted(createNote({ title, folderId }, 1000, id), deletedAt)
}

function setup(notes: Note[] | undefined, hidden: string[] = [], open = true) {
  const onClose = vi.fn()
  const onRestore = vi.fn()
  const onDeleteForever = vi.fn()
  const onEmpty = vi.fn()
  render(
    <TrashDialog
      open={open}
      onClose={onClose}
      notes={notes}
      hiddenFolderIds={new Set(hidden)}
      labels={trashLabels}
      language="en"
      now={NOW}
      onRestore={onRestore}
      onDeleteForever={onDeleteForever}
      onEmpty={onEmpty}
    />,
  )
  return { onClose, onRestore, onDeleteForever, onEmpty, user: userEvent.setup() }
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

describe('TrashDialog deleting for good', () => {
  const notes = () => [deleted('Ideas', 'a', 3000), deleted('Plans', 'b', 2000)]

  it('asks first, naming the note, and deletes the note that was chosen', async () => {
    const { user, onDeleteForever } = setup(notes())
    const buttons = screen.getAllByRole('button', { name: trashLabels.deleteForever })
    await user.click(buttons[1] as HTMLElement)
    expect(onDeleteForever).not.toHaveBeenCalled()
    const ask = screen.getByRole('dialog', { name: trashLabels.deleteForeverTitle })
    expect(within(ask).getByText('Plans')).toBeInTheDocument()
    expect(within(ask).getByText(/The note and its pictures/)).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: trashLabels.deleteForever }))
    expect(onDeleteForever).toHaveBeenCalledExactlyOnceWith('b')
  })

  it('keeps the note when the user cancels', async () => {
    const { user, onDeleteForever } = setup(notes())
    await user.click(
      screen.getAllByRole('button', { name: trashLabels.deleteForever })[0] as HTMLElement,
    )
    const ask = screen.getByRole('dialog', { name: trashLabels.deleteForeverTitle })
    await user.click(within(ask).getByRole('button', { name: trashLabels.cancel }))
    expect(onDeleteForever).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('dialog', { name: trashLabels.deleteForeverTitle }),
    ).not.toBeInTheDocument()
  })

  it('also deletes the note of a locked folder, without saying what it is', async () => {
    const { user, onDeleteForever } = setup([deleted('Diary', 'a', 3000, 'secret')], ['secret'])
    await user.click(screen.getByRole('button', { name: trashLabels.deleteForever }))
    const ask = screen.getByRole('dialog', { name: trashLabels.deleteForeverTitle })
    expect(within(ask).queryByText(/Diary/)).not.toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: trashLabels.deleteForever }))
    expect(onDeleteForever).toHaveBeenCalledExactlyOnceWith('a')
  })

  it('empties the trash after asking', async () => {
    const { user, onEmpty } = setup(notes())
    await user.click(screen.getByRole('button', { name: trashLabels.emptyTrash }))
    expect(onEmpty).not.toHaveBeenCalled()
    const ask = screen.getByRole('dialog', { name: trashLabels.emptyTrashTitle })
    expect(within(ask).getByText(trashLabels.emptyTrashMessage)).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: trashLabels.emptyTrash }))
    expect(onEmpty).toHaveBeenCalledTimes(1)
  })

  it('does not empty the trash when the user cancels', async () => {
    const { user, onEmpty } = setup(notes())
    await user.click(screen.getByRole('button', { name: trashLabels.emptyTrash }))
    const ask = screen.getByRole('dialog', { name: trashLabels.emptyTrashTitle })
    await user.click(within(ask).getByRole('button', { name: trashLabels.cancel }))
    expect(onEmpty).not.toHaveBeenCalled()
  })

  it('has no button to empty an empty trash', () => {
    setup([])
    expect(screen.queryByRole('button', { name: trashLabels.emptyTrash })).not.toBeInTheDocument()
  })
})

describe('TrashDialog days left', () => {
  it('says when each note goes for good', () => {
    setup([
      deleted('Fresh', 'a', NOW - 1 * DAY),
      deleted('Middle', 'b', NOW - 20 * DAY),
      deleted('Last day', 'c', NOW - 29.5 * DAY),
    ])
    expect(screen.getByText('Deleted for good in 29 days')).toBeInTheDocument()
    expect(screen.getByText('Deleted for good in 10 days')).toBeInTheDocument()
    expect(screen.getByText('Deleted for good tomorrow')).toBeInTheDocument()
  })

  it('says today when it goes today, and never a negative number', () => {
    setup([deleted('Old', 'a', NOW - 31 * DAY)])
    expect(screen.getByText('Deleted for good today')).toBeInTheDocument()
  })
})
