import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import type { FolderContents, FolderTreeContents } from './folderActions'
import { FolderDeleteDialog } from './FolderDeleteDialog'
import { addFolder, addSubfolder } from './operations'
import type { Folder } from './types'

const labels = {
  title: 'Delete this folder?',
  confirmLabel: 'Delete',
  cancelLabel: 'Cancel',
}

const second = {
  contentTitle: 'Delete what is inside too?',
  keepContentLabel: 'Keep the content',
  deleteContentLabel: 'Delete the content too',
}

function contentMessage(folder: Folder, inside: FolderTreeContents, locked: boolean): string {
  return locked
    ? `${folder.name} has a locked folder`
    : `${folder.name} holds ${inside.notes} notes and ${inside.folders} folders`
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

function renderDialog(folder: Folder, hidden: ReadonlySet<string> = new Set()) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <FolderDeleteDialog
      open
      folder={folder}
      message={message}
      contentMessage={contentMessage}
      hiddenFolderIds={hidden}
      onConfirm={onConfirm}
      onClose={onClose}
      {...second}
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

  it('asks a second question when the folder has something inside', async () => {
    const user = userEvent.setup()
    const { onConfirm, onClose } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(
      await screen.findByRole('dialog', { name: 'Delete what is inside too?' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Work holds 2 notes and 1 folders')).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps what is inside when the user says keep', async () => {
    const user = userEvent.setup()
    const { onConfirm } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Keep the content' }))
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('deletes what is inside when the user says so', async () => {
    const user = userEvent.setup()
    const { onConfirm } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete the content too' }))
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('closes without deleting anything when the second question is cancelled', async () => {
    const user = userEvent.setup()
    const { onConfirm, onClose } = renderDialog(await setupFolder())
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await screen.findByRole('dialog', { name: 'Delete what is inside too?' })
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('does not offer to delete the content when a folder inside is locked', async () => {
    const user = userEvent.setup()
    const folder = await setupFolder()
    const inner = (await db.folders.toArray()).find((item) => item.parentId === folder.id)
    renderDialog(folder, new Set([inner?.id ?? '']))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Work has a locked folder')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep the content' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete the content too' })).not.toBeInTheDocument()
  })

  it('confirms an empty folder with a single question', async () => {
    const user = userEvent.setup()
    const folder = await addFolder({ name: 'Empty' })
    const { onConfirm } = renderDialog(folder)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(false)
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
