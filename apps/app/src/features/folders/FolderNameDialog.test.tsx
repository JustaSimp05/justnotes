import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { FolderActionResult } from './folderActions'
import { FolderNameDialog } from './FolderNameDialog'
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
  title: 'New folder',
  fieldLabel: 'Name',
  confirmLabel: 'Create',
  cancelLabel: 'Cancel',
  emptyNameMessage: 'Write a name',
  notFoundMessage: 'The folder no longer exists',
}

function renderDialog(result: FolderActionResult = { ok: true, folder }, initialName?: string) {
  const onSubmit = vi.fn<(name: string) => Promise<FolderActionResult>>().mockResolvedValue(result)
  const onClose = vi.fn()
  render(
    <FolderNameDialog
      open
      onSubmit={onSubmit}
      onClose={onClose}
      initialName={initialName}
      {...labels}
    />,
  )
  return { onSubmit, onClose }
}

describe('FolderNameDialog', () => {
  it('shows the title and the initial name', async () => {
    renderDialog({ ok: true, folder }, 'Work')
    await screen.findByRole('dialog', { name: 'New folder' })
    expect(screen.getByLabelText('Name')).toHaveValue('Work')
  })

  it('submits the typed name and closes when it works', async () => {
    const user = userEvent.setup()
    const { onSubmit, onClose } = renderDialog()
    await user.type(await screen.findByLabelText('Name'), 'Ideas')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledWith('Ideas')
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('submits when the user presses Enter', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderDialog()
    await user.type(await screen.findByLabelText('Name'), 'Ideas{Enter}')
    expect(onSubmit).toHaveBeenCalledWith('Ideas')
  })

  it('shows a message and stays open when the name is empty', async () => {
    const user = userEvent.setup()
    const { onClose } = renderDialog({ ok: false, reason: 'empty-name' })
    await screen.findByRole('dialog', { name: 'New folder' })
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Write a name')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows another message when the folder no longer exists', async () => {
    const user = userEvent.setup()
    renderDialog({ ok: false, reason: 'not-found' })
    await screen.findByRole('dialog', { name: 'New folder' })
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The folder no longer exists')
  })

  it('clears the message when the user types again', async () => {
    const user = userEvent.setup()
    renderDialog({ ok: false, reason: 'empty-name' })
    await screen.findByRole('dialog', { name: 'New folder' })
    await user.click(screen.getByRole('button', { name: 'Create' }))
    await screen.findByRole('alert')
    await user.type(screen.getByLabelText('Name'), 'a')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('closes without submitting when the user cancels', async () => {
    const user = userEvent.setup()
    const { onSubmit, onClose } = renderDialog()
    await screen.findByRole('dialog', { name: 'New folder' })
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
