import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FolderRail } from './FolderRail'
import type { FolderRailLabels, FolderRailProps } from './FolderRail'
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

function makeFolder(id: string, name: string): Folder {
  return {
    id,
    name,
    parentId: null,
    color: 'red',
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
  }
}

const work = makeFolder('work', 'Work')
const ideas = makeFolder('ideas', 'Ideas')

function renderRail(lockStates: FolderRailProps['lockStates']) {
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
      folders={[work, ideas]}
      selectedId={null}
      lockStates={lockStates}
      labels={labels}
      {...handlers}
    />,
  )
  return handlers
}

async function openMenu(name: string) {
  fireEvent.contextMenu(screen.getByRole('button', { name }), { clientX: 120, clientY: 60 })
  return screen.findByRole('menu', { name: 'Folder options' })
}

const menuNames = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent)

describe('FolderRail with PINs', () => {
  it('says out loud that a folder is locked, and not for the others', () => {
    renderRail({ work: 'locked' })
    expect(screen.getByRole('button', { name: 'Work (Locked)' })).toHaveAttribute(
      'title',
      'Work (Locked)',
    )
    expect(screen.getByRole('button', { name: 'Ideas' })).toBeInTheDocument()
  })

  it('does not call a folder locked once its PIN was given', () => {
    renderRail({ work: 'unlocked' })
    expect(screen.getByRole('button', { name: 'Work' })).toBeInTheDocument()
  })

  it('still tells the selection of a locked folder to the screen, which is the one that asks', async () => {
    const handlers = renderRail({ work: 'locked' })
    await userEvent.click(screen.getByRole('button', { name: 'Work (Locked)' }))
    expect(handlers.onSelect).toHaveBeenCalledWith('work')
  })

  describe('the menu', () => {
    it('offers to set a PIN on a folder that has none', async () => {
      const handlers = renderRail({})
      const menu = await openMenu('Work')
      expect(menuNames(menu)).toContain('Set PIN')
      expect(menuNames(menu)).not.toContain('Change PIN')
      expect(menuNames(menu)).not.toContain('Lock now')
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Set PIN' }))
      expect(handlers.onSetPin).toHaveBeenCalledWith(work)
    })

    it('offers to change or remove the PIN of a locked folder, but not to lock it again', async () => {
      const handlers = renderRail({ work: 'locked' })
      const menu = await openMenu('Work (Locked)')
      expect(menuNames(menu)).toContain('Change PIN')
      expect(menuNames(menu)).toContain('Remove PIN')
      expect(menuNames(menu)).not.toContain('Set PIN')
      expect(menuNames(menu)).not.toContain('Lock now')
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Remove PIN' }))
      expect(handlers.onRemovePin).toHaveBeenCalledWith(work)
    })

    it('calls the change of the PIN', async () => {
      const handlers = renderRail({ work: 'locked' })
      const menu = await openMenu('Work (Locked)')
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Change PIN' }))
      expect(handlers.onChangePin).toHaveBeenCalledWith(work)
    })

    it('offers to lock an open folder again', async () => {
      const handlers = renderRail({ work: 'unlocked' })
      const menu = await openMenu('Work')
      expect(menuNames(menu)).toContain('Lock now')
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Lock now' }))
      expect(handlers.onLockNow).toHaveBeenCalledWith(work)
    })
  })
})
