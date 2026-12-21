import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FolderRail } from './FolderRail'
import type { FolderRailLabels, FolderRailProps } from './FolderRail'
import { NOTE_DRAG_TYPE } from './noteDrag'
import type { Folder } from './types'

const labels: FolderRailLabels = {
  label: 'Folders',
  allNotes: 'All notes',
  newFolder: 'New folder',
  newSubfolder: 'New subfolder',
  moveTo: 'Move to…',
  topLevel: 'Top level',
  folderOptions: 'Folder options',
  rename: 'Rename',
  delete: 'Delete',
  setPin: 'Set PIN',
  changePin: 'Change PIN',
  removePin: 'Remove PIN',
  lockNow: 'Lock now',
  locked: 'Locked',
  conflict: 'In conflict',
  changeColor: 'Change color',
}

function makeFolder(id: string, name: string, color: string): Folder {
  return { id, name, parentId: null, color, createdAt: 1000, updatedAt: 1000, deletedAt: null }
}

const work = makeFolder('work', 'Work', 'red')
const ideas = makeFolder('ideas', 'Ideas', 'green')

function renderRail(
  selectedId: string | null = null,
  lockStates: FolderRailProps['lockStates'] = {},
  folders: Folder[] = [work, ideas],
) {
  const handlers = {
    onSelect: vi.fn(),
    onCreate: vi.fn(),
    onNewSubfolder: vi.fn(),
    moveTargets: () => [],
    onMove: vi.fn(),
    onRename: vi.fn(),
    onDelete: vi.fn(),
    onChangeColor: vi.fn(),
    onDropNote: vi.fn(),
    onSetPin: vi.fn(),
    onChangePin: vi.fn(),
    onRemovePin: vi.fn(),
    onLockNow: vi.fn(),
  }
  render(
    <FolderRail
      folders={folders}
      selectedId={selectedId}
      lockStates={lockStates}
      labels={labels}
      {...handlers}
    />,
  )
  return handlers
}

function noteTransfer(noteId: string) {
  return {
    types: [NOTE_DRAG_TYPE],
    getData: (type: string) => (type === NOTE_DRAG_TYPE ? noteId : ''),
    dropEffect: 'none',
  }
}

function otherTransfer() {
  return { types: ['text/plain'], getData: () => 'hello', dropEffect: 'none' }
}

async function openMenu(name: string) {
  fireEvent.contextMenu(screen.getByRole('button', { name }), { clientX: 120, clientY: 60 })
  return screen.findByRole('menu', { name: 'Folder options' })
}

describe('FolderRail', () => {
  it('shows "All notes", one tile per folder and the new folder button', () => {
    renderRail()
    expect(screen.getAllByRole('button')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'All notes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ideas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New folder' })).toBeInTheDocument()
  })

  it('shows the first letter of each folder', () => {
    renderRail()
    expect(screen.getByText('W')).toBeInTheDocument()
    expect(screen.getByText('I')).toBeInTheDocument()
  })

  it('shows the folder name as a tooltip', () => {
    renderRail()
    expect(screen.getByRole('button', { name: 'Work' })).toHaveAttribute('title', 'Work')
  })

  it('marks "All notes" as current when no folder is selected', () => {
    renderRail(null)
    expect(screen.getByRole('button', { name: 'All notes' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Work' })).not.toHaveAttribute('aria-current')
  })

  it('marks the selected folder as current', () => {
    renderRail('ideas')
    expect(screen.getByRole('button', { name: 'Ideas' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'All notes' })).not.toHaveAttribute('aria-current')
  })

  it('selects a folder or "All notes" when clicked', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderRail('work')
    await user.click(screen.getByRole('button', { name: 'Ideas' }))
    expect(onSelect).toHaveBeenLastCalledWith('ideas')
    await user.click(screen.getByRole('button', { name: 'All notes' }))
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })

  it('asks to create a folder', async () => {
    const user = userEvent.setup()
    const { onCreate } = renderRail()
    await user.click(screen.getByRole('button', { name: 'New folder' }))
    expect(onCreate).toHaveBeenCalledTimes(1)
  })

  it('opens the folder menu with the right click', async () => {
    renderRail()
    const menu = await openMenu('Work')
    expect(within(menu).getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Change color' })).toBeInTheDocument()
  })

  it('opens the folder menu with Shift+F10', async () => {
    renderRail()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Work' }), {
      key: 'F10',
      shiftKey: true,
    })
    expect(await screen.findByRole('menu', { name: 'Folder options' })).toBeInTheDocument()
  })

  it('renames from the menu', async () => {
    const user = userEvent.setup()
    const { onRename } = renderRail()
    const menu = await openMenu('Work')
    await user.click(within(menu).getByRole('menuitem', { name: 'Rename' }))
    expect(onRename).toHaveBeenCalledWith(work)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('deletes from the menu', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderRail()
    const menu = await openMenu('Ideas')
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledWith(ideas)
  })

  it('asks to change the color from the menu', async () => {
    const user = userEvent.setup()
    const { onChangeColor } = renderRail()
    const menu = await openMenu('Work')
    await user.click(within(menu).getByRole('menuitem', { name: 'Change color' }))
    expect(onChangeColor).toHaveBeenCalledWith(work)
  })

  it('has no list of colors in the menu any more', async () => {
    renderRail()
    const menu = await openMenu('Work')
    expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0)
  })

  it('paints the tile with any color, and the letter in the one that reads well', () => {
    const light = makeFolder('light', 'Sun', '#fde047')
    const dark = makeFolder('dark', 'Night', '#1e3a8a')
    renderRail(null, {}, [light, dark])
    const sun = screen.getByRole('button', { name: 'Sun' })
    const night = screen.getByRole('button', { name: 'Night' })
    expect(sun).toHaveStyle({ backgroundColor: '#fde047' })
    expect(night).toHaveStyle({ backgroundColor: '#1e3a8a' })
    expect(sun.querySelector('span')).toHaveStyle({ color: '#000000' })
    expect(night.querySelector('span')).toHaveStyle({ color: '#ffffff' })
  })

  it('moves a dropped note into the folder', () => {
    const { onDropNote } = renderRail()
    fireEvent.drop(screen.getByRole('button', { name: 'Work' }), {
      dataTransfer: noteTransfer('note-1'),
    })
    expect(onDropNote).toHaveBeenCalledWith('work', 'note-1')
  })

  it('takes a note out of its folder when it is dropped on "All notes"', () => {
    const { onDropNote } = renderRail('work')
    fireEvent.drop(screen.getByRole('button', { name: 'All notes' }), {
      dataTransfer: noteTransfer('note-1'),
    })
    expect(onDropNote).toHaveBeenCalledWith(null, 'note-1')
  })

  it('ignores drops that are not notes', () => {
    const { onDropNote } = renderRail()
    fireEvent.drop(screen.getByRole('button', { name: 'Work' }), {
      dataTransfer: otherTransfer(),
    })
    expect(onDropNote).not.toHaveBeenCalled()
  })

  it('only accepts note drags', () => {
    renderRail()
    const tile = screen.getByRole('button', { name: 'Work' })
    expect(fireEvent.dragOver(tile, { dataTransfer: noteTransfer('note-1') })).toBe(false)
    expect(fireEvent.dragOver(tile, { dataTransfer: otherTransfer() })).toBe(true)
  })
})
