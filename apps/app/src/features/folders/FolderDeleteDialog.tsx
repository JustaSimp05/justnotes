import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { countFolderTree } from './folderActions'
import type { FolderContents, FolderTreeContents } from './folderActions'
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
  // The second question, asked when the folder has something inside: delete that too, or keep it.
  contentTitle: string
  // `locked` is true when a folder inside has a PIN, so its content cannot be deleted from here.
  contentMessage: (folder: Folder, inside: FolderTreeContents, locked: boolean) => string
  keepContentLabel: string
  deleteContentLabel: string
  // The folders whose PIN was not given: what is inside them is never deleted from here.
  hiddenFolderIds: ReadonlySet<string>
  // `deleteContents` is true when the user chose to delete what is inside too.
  onConfirm: (deleteContents: boolean) => void
  onClose: () => void
}

export function FolderDeleteDialog({
  open,
  folder,
  title,
  message,
  confirmLabel,
  cancelLabel,
  contentTitle,
  contentMessage,
  keepContentLabel,
  deleteContentLabel,
  hiddenFolderIds,
  onConfirm,
  onClose,
}: FolderDeleteDialogProps) {
  const contents = useFolderContents(folder.id)
  // What is inside, once the user has said yes to the first question.
  const [inside, setInside] = useState<FolderTreeContents | null>(null)
  const locked = inside !== null && inside.folderIds.some((id) => hiddenFolderIds.has(id))

  async function handleFirstConfirm() {
    const tree = await countFolderTree(folder.id)
    // An empty folder needs no second question.
    if (tree.notes === 0 && tree.folders === 0) onConfirm(false)
    else setInside(tree)
  }

  if (inside !== null) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title={contentTitle}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button variant="secondary" onClick={() => onConfirm(false)}>
              {keepContentLabel}
            </Button>
            {locked ? null : <Button onClick={() => onConfirm(true)}>{deleteContentLabel}</Button>}
          </>
        }
      >
        <p className="text-ink-muted">{contentMessage(folder, inside, locked)}</p>
      </Modal>
    )
  }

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
          <Button onClick={() => void handleFirstConfirm()}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-ink-muted">{contents ? message(folder, contents) : ''}</p>
    </Modal>
  )
}
