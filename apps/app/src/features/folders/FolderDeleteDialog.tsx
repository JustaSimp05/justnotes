import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { FolderContents } from './folderActions'
import type { Folder } from './types'
import { useFolderContents } from './useFolderContents'

export type FolderDeleteDialogProps = {
  open: boolean
  folder: Folder
  title: string
  // Builds the text once the counts are known, for example
  // "3 notes and 2 subfolders will move up one level".
  message: (folder: Folder, contents: FolderContents) => string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onClose: () => void
}

export function FolderDeleteDialog({
  open,
  folder,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onClose,
}: FolderDeleteDialogProps) {
  const contents = useFolderContents(folder.id)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-ink-muted">{contents ? message(folder, contents) : ''}</p>
    </Modal>
  )
}
