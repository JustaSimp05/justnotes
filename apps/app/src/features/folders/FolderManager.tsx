import { useState, type ComponentProps } from 'react'
import { createFolderNamed, renameFolderNamed } from './folderActions'
import { FolderActionsBar } from './FolderActionsBar'
import { FolderDeleteDialog } from './FolderDeleteDialog'
import { FolderNameDialog } from './FolderNameDialog'
import { deleteFolder } from './operations'
import type { Folder } from './types'

export type FolderManagerLabels = {
  actions: ComponentProps<typeof FolderActionsBar>['labels']
  nameField: string
  cancel: string
  emptyName: string
  notFound: string
  createTitle: string
  createSubfolderTitle: string
  create: string
  renameTitle: string
  save: string
  deleteTitle: string
  deleteConfirm: string
  deleteMessage: ComponentProps<typeof FolderDeleteDialog>['message']
}

type FolderManagerProps = {
  selectedFolder: Folder | null
  onSelectFolder: (folderId: string | null) => void
  labels: FolderManagerLabels
}

type OpenDialog =
  | { kind: 'create' }
  | { kind: 'subfolder'; parent: Folder }
  | { kind: 'rename'; folder: Folder }
  | { kind: 'delete'; folder: Folder }

export function FolderManager({ selectedFolder, onSelectFolder, labels }: FolderManagerProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null)

  const close = () => setDialog(null)

  async function create(name: string, parentId: string | null) {
    const result = await createFolderNamed(name, parentId)
    if (result.ok) onSelectFolder(result.folder.id)
    return result
  }

  async function remove(folder: Folder) {
    await deleteFolder(folder.id)
    onSelectFolder(null)
    close()
  }

  return (
    <>
      <FolderActionsBar
        selectedFolder={selectedFolder}
        labels={labels.actions}
        onNewFolder={() => setDialog({ kind: 'create' })}
        onNewSubfolder={(parent) => setDialog({ kind: 'subfolder', parent })}
        onRename={(folder) => setDialog({ kind: 'rename', folder })}
        onDelete={(folder) => setDialog({ kind: 'delete', folder })}
      />

      {dialog?.kind === 'create' && (
        <FolderNameDialog
          open
          title={labels.createTitle}
          fieldLabel={labels.nameField}
          confirmLabel={labels.create}
          cancelLabel={labels.cancel}
          emptyNameMessage={labels.emptyName}
          notFoundMessage={labels.notFound}
          onSubmit={(name) => create(name, null)}
          onClose={close}
        />
      )}

      {dialog?.kind === 'subfolder' && (
        <FolderNameDialog
          open
          title={labels.createSubfolderTitle}
          fieldLabel={labels.nameField}
          confirmLabel={labels.create}
          cancelLabel={labels.cancel}
          emptyNameMessage={labels.emptyName}
          notFoundMessage={labels.notFound}
          onSubmit={(name) => create(name, dialog.parent.id)}
          onClose={close}
        />
      )}

      {dialog?.kind === 'rename' && (
        <FolderNameDialog
          open
          title={labels.renameTitle}
          fieldLabel={labels.nameField}
          confirmLabel={labels.save}
          cancelLabel={labels.cancel}
          emptyNameMessage={labels.emptyName}
          notFoundMessage={labels.notFound}
          initialName={dialog.folder.name}
          onSubmit={(name) => renameFolderNamed(dialog.folder.id, name)}
          onClose={close}
        />
      )}

      {dialog?.kind === 'delete' && (
        <FolderDeleteDialog
          open
          folder={dialog.folder}
          title={labels.deleteTitle}
          message={labels.deleteMessage}
          confirmLabel={labels.deleteConfirm}
          cancelLabel={labels.cancel}
          onConfirm={() => remove(dialog.folder)}
          onClose={close}
        />
      )}
    </>
  )
}
