import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FolderTreeView } from './FolderTreeView'
import { buildFolderTree } from './folderTree'
import type { Folder } from './types'

const labels = { label: 'Folders', allNotesLabel: 'All notes' }

function makeFolder(id: string, name: string, parentId: string | null = null): Folder {
  return { id, name, parentId, createdAt: 1000, updatedAt: 1000, deletedAt: null }
}

const folders = [
  makeFolder('work', 'Work'),
  makeFolder('ideas', 'Ideas', 'work'),
  makeFolder('home', 'Home'),
]

function renderTree(selectedId: string | null = null) {
  const onSelect = vi.fn()
  render(
    <FolderTreeView
      nodes={buildFolderTree(folders)}
      selectedId={selectedId}
      onSelect={onSelect}
      {...labels}
    />,
  )
  return { onSelect }
}

describe('FolderTreeView', () => {
  it('shows only "All notes" when there are no folders', () => {
    render(<FolderTreeView nodes={[]} selectedId={null} onSelect={() => {}} {...labels} />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'All notes' })).toBeInTheDocument()
  })

  it('shows every folder, including nested ones', () => {
    renderTree()
    expect(screen.getByRole('button', { name: 'Work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ideas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument()
  })

  it('puts a nested folder inside its parent', () => {
    renderTree()
    const workItem = screen.getByRole('button', { name: 'Work' }).closest('li')
    expect(workItem).toContainElement(screen.getByRole('button', { name: 'Ideas' }))
    expect(workItem).not.toContainElement(screen.getByRole('button', { name: 'Home' }))
  })

  it('marks "All notes" as current when no folder is selected', () => {
    renderTree(null)
    expect(screen.getByRole('button', { name: 'All notes' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Work' })).not.toHaveAttribute('aria-current')
  })

  it('marks the selected folder as current', () => {
    renderTree('ideas')
    expect(screen.getByRole('button', { name: 'Ideas' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'All notes' })).not.toHaveAttribute('aria-current')
  })

  it('selects "All notes" with null', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderTree('work')
    await user.click(screen.getByRole('button', { name: 'All notes' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('selects a folder by its id', async () => {
    const user = userEvent.setup()
    const { onSelect } = renderTree()
    await user.click(screen.getByRole('button', { name: 'Ideas' }))
    expect(onSelect).toHaveBeenCalledWith('ideas')
  })

  it('exposes the tree as a labelled navigation', () => {
    renderTree()
    expect(screen.getByRole('navigation', { name: 'Folders' })).toBeInTheDocument()
  })
})
