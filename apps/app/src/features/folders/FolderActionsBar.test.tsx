import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FolderActionsBar } from './FolderActionsBar'
import type { Folder } from './types'

const folder: Folder = {
  id: 'a',
  name: 'Work',
  parentId: null,
  createdAt: 1000,
  updatedAt: 1000,
  deletedAt: null,
}

const labels = {
  newFolder: 'New folder',
  newSubfolder: 'New subfolder',
  rename: 'Rename',
  remove: 'Delete',
}

function renderBar(selectedFolder: Folder | null) {
  const handlers = {
    onNewFolder: vi.fn(),
    onNewSubfolder: vi.fn(),
    onRename: vi.fn(),
    onDelete: vi.fn(),
  }
  render(<FolderActionsBar selectedFolder={selectedFolder} labels={labels} {...handlers} />)
  return handlers
}

describe('FolderActionsBar', () => {
  it('only offers a new folder when "all notes" is selected', () => {
    renderBar(null)
    expect(screen.getByRole('button', { name: 'New folder' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New subfolder' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('offers all four actions when a folder is selected', () => {
    renderBar(folder)
    expect(screen.getAllByRole('button')).toHaveLength(4)
  })

  it('calls onNewFolder', async () => {
    const user = userEvent.setup()
    const { onNewFolder } = renderBar(folder)
    await user.click(screen.getByRole('button', { name: 'New folder' }))
    expect(onNewFolder).toHaveBeenCalledTimes(1)
  })

  it('calls onNewSubfolder with the selected folder', async () => {
    const user = userEvent.setup()
    const { onNewSubfolder } = renderBar(folder)
    await user.click(screen.getByRole('button', { name: 'New subfolder' }))
    expect(onNewSubfolder).toHaveBeenCalledWith(folder)
  })

  it('calls onRename with the selected folder', async () => {
    const user = userEvent.setup()
    const { onRename } = renderBar(folder)
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    expect(onRename).toHaveBeenCalledWith(folder)
  })

  it('calls onDelete with the selected folder', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderBar(folder)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledWith(folder)
  })
})
