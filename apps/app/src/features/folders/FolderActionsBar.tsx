import { Button } from '../../components/ui/Button'
import type { Folder } from './types'

export type FolderActionsLabels = {
  newFolder: string
  newSubfolder: string
  rename: string
  remove: string
}

export type FolderActionsBarProps = {
  // null means "all notes": only a new top-level folder can be created.
  selectedFolder: Folder | null
  labels: FolderActionsLabels
  onNewFolder: () => void
  onNewSubfolder: (folder: Folder) => void
  onRename: (folder: Folder) => void
  onDelete: (folder: Folder) => void
}

export function FolderActionsBar({
  selectedFolder,
  labels,
  onNewFolder,
  onNewSubfolder,
  onRename,
  onDelete,
}: FolderActionsBarProps) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="ghost" onClick={onNewFolder}>
        {labels.newFolder}
      </Button>
      {selectedFolder ? (
        <>
          <Button variant="ghost" onClick={() => onNewSubfolder(selectedFolder)}>
            {labels.newSubfolder}
          </Button>
          <Button variant="ghost" onClick={() => onRename(selectedFolder)}>
            {labels.rename}
          </Button>
          <Button variant="ghost" onClick={() => onDelete(selectedFolder)}>
            {labels.remove}
          </Button>
        </>
      ) : null}
    </div>
  )
}
