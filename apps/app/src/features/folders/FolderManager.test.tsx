import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { createNote } from '../notes/note'
import { getNote, saveNote } from '../notes/storage'
import { createFolder } from './folder'
import { FolderManager, type FolderManagerLabels } from './FolderManager'
import { listFolders, saveFolder } from './storage'
import type { Folder } from './types'

const labels: FolderManagerLabels = {
  actions: {
    newFolder: 'New folder',
    newSubfolder: 'New subfolder',
    rename: 'Rename',
    remove: 'Delete folder',
  },
  nameField: 'Name',
  cancel: 'Cancel',
  emptyName: 'Write a name',
  notFound: 'Folder not found',
  createTitle: 'Create folder',
  createSubfolderTitle: 'Create subfolder',
  create: 'Create',
  renameTitle: 'Rename folder',
  save: 'Save',
  deleteTitle: 'Delete folder?',
  deleteConfirm: 'Delete',
  deleteMessage: (folder, contents) =>
    `${folder.name} has ${contents.notes} notes and ${contents.subfolders} folders.`,
}

function renderManager(selectedFolder: Folder | null = null) {
  const onSelectFolder = vi.fn()
  render(
    <FolderManager
      selectedFolder={selectedFolder}
      onSelectFolder={onSelectFolder}
      labels={labels}
    />,
  )
  return { onSelectFolder }
}

beforeEach(async () => {
  await db.folders.clear()
  await db.notes.clear()
})

describe('FolderManager', () => {
  it('creates a top-level folder and selects it', async () => {
    const { onSelectFolder } = renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create folder' })
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Work' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(onSelectFolder).toHaveBeenCalledTimes(1))
    const folders = await listFolders()
    expect(folders.map((folder) => folder.name)).toEqual(['Work'])
    expect(folders.map((folder) => folder.parentId)).toEqual([null])
    expect(onSelectFolder).toHaveBeenCalledWith(folders[0]?.id)
  })

  it('does not create a folder with an empty name', async () => {
    const { onSelectFolder } = renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create folder' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }))

    const alert = await within(dialog).findByRole('alert')
    expect(alert.textContent).toContain('Write a name')
    expect(await listFolders()).toEqual([])
    expect(onSelectFolder).not.toHaveBeenCalled()
  })

  it('creates a subfolder inside the selected folder', async () => {
    const parent = createFolder({ name: 'Work' }, 1000, 'work')
    await saveFolder(parent)
    const { onSelectFolder } = renderManager(parent)

    fireEvent.click(screen.getByRole('button', { name: 'New subfolder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create subfolder' })
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Projects' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(onSelectFolder).toHaveBeenCalledTimes(1))
    const folders = await listFolders()
    const child = folders.find((folder) => folder.name === 'Projects')
    expect(child?.parentId).toBe('work')
  })

  it('renames the selected folder', async () => {
    const folder = createFolder({ name: 'Work' }, 1000, 'work')
    await saveFolder(folder)
    const { onSelectFolder } = renderManager(folder)

    fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename folder' })
    const input = within(dialog).getByLabelText('Name') as HTMLInputElement
    expect(input.value).toBe('Work')
    fireEvent.change(input, { target: { value: 'Office' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect((await listFolders()).map((item) => item.name)).toEqual(['Office'])
    })
    expect(onSelectFolder).not.toHaveBeenCalled()
  })

  it('shows what the folder holds, then deletes it and goes back to all notes', async () => {
    const work = createFolder({ name: 'Work' }, 1000, 'work')
    await saveFolder(work)
    await saveFolder(createFolder({ name: 'Projects', parentId: 'work' }, 1000, 'projects'))
    await saveNote(createNote({ title: 'Plan', folderId: 'work' }, 1000, 'n1'))
    const { onSelectFolder } = renderManager(work)

    fireEvent.click(screen.getByRole('button', { name: 'Delete folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete folder?' })
    expect(await within(dialog).findByText('Work has 1 notes and 1 folders.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onSelectFolder).toHaveBeenCalledWith(null))
    const folders = await listFolders()
    expect(folders.map((folder) => folder.name)).toEqual(['Projects'])
    expect(folders.map((folder) => folder.parentId)).toEqual([null])
    expect((await getNote('n1'))?.folderId).toBeNull()
  })

  it('closes the dialog without changes when cancelled', async () => {
    renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }))
    const dialog = await screen.findByRole('dialog', { name: 'Create folder' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await listFolders()).toEqual([])
  })
})
