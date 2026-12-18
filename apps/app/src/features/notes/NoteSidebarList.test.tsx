import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createFolder } from '../folders/folder'
import { NOTE_DRAG_TYPE } from '../folders/noteDrag'
import { createNote } from './note'
import { NoteSidebarList } from './NoteSidebarList'
import type { NoteSidebarListLabels, NoteSidebarListProps } from './NoteSidebarList'

const labels: NoteSidebarListLabels = {
  untitled: 'Untitled',
  empty: 'No notes here',
  options: 'Note options',
  moreOptions: 'More options',
  moveToFolder: 'Move to folder',
  noFolder: 'No folder',
  unnamedFolder: 'Unnamed folder',
  conflict: 'In conflict',
  deleteNote: 'Delete note',
  pin: 'Pin note',
  unpin: 'Unpin note',
  pinned: 'Pinned note',
}

const ideas = createNote({ title: 'Ideas' }, 3000, 'ideas')
const plan = createNote({ title: 'Plan', folderId: 'work' }, 2000, 'plan')
const loose = createNote({}, 1000, 'loose')
const work = createFolder({ name: 'Work' }, 1000, 'work')
const home = createFolder({ name: 'Home' }, 1000, 'home')

function renderList(overrides: Partial<NoteSidebarListProps> = {}) {
  const handlers = {
    onSelect: vi.fn(),
    onMoveToFolder: vi.fn(),
    onDeleteNote: vi.fn(),
    onDropNoteOnNote: vi.fn(),
  }
  render(
    <NoteSidebarList
      notes={[ideas, plan, loose]}
      folders={[work, home]}
      selectedId={null}
      labels={labels}
      {...handlers}
      {...overrides}
    />,
  )
  return handlers
}

// A small stand-in for the browser's DataTransfer, which jsdom does not provide.
function makeDataTransfer(noteId?: string) {
  const data = new Map<string, string>()
  const transfer = {
    types: [] as string[],
    effectAllowed: 'uninitialized',
    dropEffect: 'none',
    setData(type: string, value: string) {
      data.set(type, value)
      transfer.types = Array.from(data.keys())
    },
    getData(type: string) {
      return data.get(type) ?? ''
    },
  }
  if (noteId) transfer.setData(NOTE_DRAG_TYPE, noteId)
  return transfer as unknown as DataTransfer
}

function rowOf(title: string) {
  return screen.getByRole('button', { name: title }).closest('li') as HTMLElement
}

describe('NoteSidebarList', () => {
  it('shows only the title of each note by default', () => {
    const note = createNote({ title: 'Ideas', content: 'Buy milk' }, 3000, 'ideas')
    renderList({ notes: [note] })
    expect(screen.getByRole('button', { name: 'Ideas' })).toBeInTheDocument()
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument()
  })

  it('shows the date and the start of the text under the title when asked', () => {
    const created = Date.UTC(2020, 5, 15, 12)
    const note = createNote({ title: 'Ideas', content: 'Buy milk\nand eggs' }, created, 'ideas')
    renderList({ notes: [note], preview: { dateField: 'updatedAt', language: 'en' } })
    const button = screen.getByRole('button', { name: /Ideas/ })
    expect(button).toHaveTextContent('Buy milk and eggs')
    // The date is from long ago, so it shows the year.
    expect(button).toHaveTextContent('2020')
  })

  it('shows the creation date when the list is sorted by it', () => {
    const note = createNote({ title: 'Ideas' }, Date.UTC(2020, 5, 15, 12), 'ideas')
    const edited = { ...note, updatedAt: Date.UTC(2023, 5, 15, 12) }
    renderList({ notes: [edited], preview: { dateField: 'createdAt', language: 'en' } })
    expect(screen.getByRole('button', { name: /Ideas/ })).toHaveTextContent('2020')
  })

  it('shows the notes, with a label for the ones without a title', () => {
    renderList()
    expect(screen.getByRole('button', { name: 'Ideas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Plan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Untitled' })).toBeInTheDocument()
  })

  it('shows a message when there are no notes', () => {
    renderList({ notes: [] })
    expect(screen.getByText('No notes here')).toBeInTheDocument()
  })

  it('marks the selected note', () => {
    renderList({ selectedId: 'plan' })
    expect(screen.getByRole('button', { name: 'Plan' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'Ideas' })).not.toHaveAttribute('aria-current')
  })

  it('selects a note when it is clicked', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderList()
    await user.click(screen.getByRole('button', { name: 'Ideas' }))
    expect(onSelect).toHaveBeenCalledWith('ideas')
  })

  it('opens the menu with a right click', async () => {
    renderList()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Ideas' }))
    expect(await screen.findByRole('menu', { name: 'Note options' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Delete note' })).toBeInTheDocument()
  })

  it('opens the menu from the more options button', async () => {
    const user = userEvent.setup()
    renderList()
    const buttons = screen.getAllByRole('button', { name: 'More options' })
    await user.click(buttons[0] as HTMLElement)
    expect(await screen.findByRole('menu', { name: 'Note options' })).toBeInTheDocument()
  })

  it('moves the note to a folder from the submenu', async () => {
    const user = userEvent.setup()
    const { onMoveToFolder } = renderList()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Ideas' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to folder' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Work' }))
    expect(onMoveToFolder).toHaveBeenCalledWith('ideas', 'work')
  })

  it('shows a check on the current folder and lets the note leave it', async () => {
    const user = userEvent.setup()
    const { onMoveToFolder } = renderList()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Plan' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Move to folder' }))
    expect(await screen.findByRole('menuitemradio', { name: 'Work' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('menuitemradio', { name: 'No folder' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await user.click(screen.getByRole('menuitemradio', { name: 'No folder' }))
    expect(onMoveToFolder).toHaveBeenCalledWith('plan', null)
  })

  it('asks to delete the note from the menu', async () => {
    const user = userEvent.setup()
    const { onDeleteNote } = renderList()
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Ideas' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete note' }))
    expect(onDeleteNote).toHaveBeenCalledWith('ideas')
  })

  it('starts a drag with the id of the note', () => {
    renderList()
    const dataTransfer = makeDataTransfer()
    fireEvent.dragStart(rowOf('Ideas'), { dataTransfer })
    expect(dataTransfer.getData(NOTE_DRAG_TYPE)).toBe('ideas')
  })

  it('reports a note dropped on another note', () => {
    const { onDropNoteOnNote } = renderList()
    fireEvent.drop(rowOf('Plan'), { dataTransfer: makeDataTransfer('ideas') })
    expect(onDropNoteOnNote).toHaveBeenCalledWith('ideas', 'plan')
  })

  it('ignores a note dropped on itself', () => {
    const { onDropNoteOnNote } = renderList()
    fireEvent.drop(rowOf('Ideas'), { dataTransfer: makeDataTransfer('ideas') })
    expect(onDropNoteOnNote).not.toHaveBeenCalled()
  })

  it('accepts only notes as drop content', () => {
    renderList()
    const withNote = fireEvent.dragOver(rowOf('Plan'), { dataTransfer: makeDataTransfer('ideas') })
    expect(withNote).toBe(false)

    const other = makeDataTransfer()
    other.setData('text/plain', 'hello')
    expect(fireEvent.dragOver(rowOf('Plan'), { dataTransfer: other })).toBe(true)
  })
})

describe('NoteSidebarList notes in conflict', () => {
  it('marks only the notes in conflict, with a text and not just a color', () => {
    renderList({ conflictIds: new Set(['plan']) })
    const marked = screen.getByRole('button', { name: /Plan/ })
    expect(marked).toHaveTextContent('In conflict')
    expect(marked.closest('li')?.className).toContain('border-conflict')
    expect(screen.getByRole('button', { name: 'Ideas' }).closest('li')?.className).not.toContain(
      'conflict',
    )
    expect(screen.getAllByText('In conflict')).toHaveLength(1)
  })

  it('shows nothing special when no note is in conflict', () => {
    renderList()
    expect(screen.queryByText('In conflict')).not.toBeInTheDocument()
  })
})

describe('NoteSidebarList pins', () => {
  it('marks the pinned notes and offers to take the pin off', async () => {
    const onTogglePin = vi.fn()
    renderList({ pinnedIds: new Set(['plan']), onTogglePin })
    expect(screen.getAllByRole('img', { name: 'Pinned note' })).toHaveLength(1)
    const user = userEvent.setup()
    const buttons = screen.getAllByRole('button', { name: 'More options' })
    await user.click(buttons[1])
    await user.click(await screen.findByRole('menuitem', { name: 'Unpin note' }))
    expect(onTogglePin).toHaveBeenCalledWith('plan', true)
  })

  it('offers to pin a note that is not pinned', async () => {
    const onTogglePin = vi.fn()
    renderList({ pinnedIds: new Set(), onTogglePin })
    const user = userEvent.setup()
    await user.click(screen.getAllByRole('button', { name: 'More options' })[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Pin note' }))
    expect(onTogglePin).toHaveBeenCalledWith('ideas', false)
  })

  it('has no pin entry nor marks when pins do not apply', async () => {
    renderList()
    expect(screen.queryByRole('img', { name: 'Pinned note' })).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'More options' })[0])
    await screen.findByRole('menuitem', { name: 'Move to folder' })
    expect(screen.queryByRole('menuitem', { name: 'Pin note' })).not.toBeInTheDocument()
  })
})
