import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import type { FolderContents } from './folderActions'
import { FolderDeleteDialog } from './FolderDeleteDialog'
import { addFolder, addSubfolder } from './operations'
import type { Folder } from './types'

const labels = {
  title: 'Delete this folder?',
  confirmLabel: 'Delete',
  cancelLabel: 'Cancel',
}

function message(folder: Folder, contents: FolderContents): string {
  return `${folder.name}: ${contents.notes} notes, ${contents.subfolders} subfolders`
}

async function setupFolder(): Promise<Folder> {
  const folder = await addFolder({ name: 'Work' })
  await addNote({ title: 'A', folderId: folder.id })
  await addNote({ title: 'B', folderId: folder.id })
  await addSubfolder(folder.id, { name: 'Projects' })
  return folder
}

function renderDialog(folder: Folder) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <FolderDeleteDialog
      open
      folder={folder}
      message={message}
      onConfirm={onConfirm}
      onClose={onClose}
      {...labels}
    />,
  )
  return { onConfirm, onClose }
}

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('FolderDeleteDialog', () => {
  it('shows the title and the message with the counts', async () => {
    renderDialog(await setupFolder())
    await screen.findByRole('dialog', { name: 'Delete this folder?' })
    expect(await screen.findByText('Work: 2 notes, 1 subfolders')).toBeInTheDocument()
  })

  it('calls onConfirm when the user confirms', async () => {
    const user = userEvent.setup()
    const { onConfirm, onClose } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('calls onClose when the user cancels', async () => {
    const user = userEvent.setup()
    const { onConfirm, onClose } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('updates the counts when a note is added', async () => {
    const folder = await setupFolder()
    renderDialog(folder)
    await screen.findByText('Work: 2 notes, 1 subfolders')
    await addNote({ title: 'C', folderId: folder.id })
    expect(await screen.findByText('Work: 3 notes, 1 subfolders')).toBeInTheDocument()
  })
})
