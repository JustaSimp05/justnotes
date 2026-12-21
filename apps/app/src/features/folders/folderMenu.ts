import type { MenuItem } from '../../components/ui/ContextMenu'
import type { FolderLockState } from '../lock/folderLocked'
import type { Folder } from './types'

export type FolderMenuLabels = {
  newSubfolder: string
  rename: string
  delete: string
  setPin: string
  changePin: string
  removePin: string
  lockNow: string
  changeColor: string
}

export type FolderMenuActions = {
  onNewSubfolder: (folder: Folder) => void
  onRename: (folder: Folder) => void
  onDelete: (folder: Folder) => void
  onChangeColor: (folder: Folder) => void
  onSetPin: (folder: Folder) => void
  onChangePin: (folder: Folder) => void
  onRemovePin: (folder: Folder) => void
  onLockNow: (folder: Folder) => void
}

// The options of a folder, the same wherever its menu is opened (the rail, or the list of
// subfolders).
export function buildFolderMenuItems(
  folder: Folder,
  lock: FolderLockState,
  labels: FolderMenuLabels,
  actions: FolderMenuActions,
): MenuItem[] {
  const lockItems: MenuItem[] =
    lock === 'none'
      ? [{ id: 'set-pin', label: labels.setPin, onSelect: () => actions.onSetPin(folder) }]
      : [
          {
            id: 'change-pin',
            label: labels.changePin,
            onSelect: () => actions.onChangePin(folder),
          },
          {
            id: 'remove-pin',
            label: labels.removePin,
            onSelect: () => actions.onRemovePin(folder),
          },
          ...(lock === 'unlocked'
            ? [{ id: 'lock-now', label: labels.lockNow, onSelect: () => actions.onLockNow(folder) }]
            : []),
        ]
  return [
    {
      id: 'new-subfolder',
      label: labels.newSubfolder,
      onSelect: () => actions.onNewSubfolder(folder),
    },
    { id: 'rename', label: labels.rename, onSelect: () => actions.onRename(folder) },
    ...lockItems.map((item, index) => ({ ...item, separatorBefore: index === 0 })),
    {
      id: 'color',
      label: labels.changeColor,
      separatorBefore: true,
      onSelect: () => actions.onChangeColor(folder),
    },
    {
      id: 'delete',
      label: labels.delete,
      danger: true,
      separatorBefore: true,
      onSelect: () => actions.onDelete(folder),
    },
  ]
}
