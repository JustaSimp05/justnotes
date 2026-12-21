import type { MenuItem } from '../../components/ui/ContextMenu'
import type { FolderLockState } from '../lock/folderLocked'
import type { Folder } from './types'

export type FolderMenuLabels = {
  moveTo: string
  topLevel: string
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
  // The folders this one can go inside (never itself or one of its own folders), with their path.
  moveTargets: (folder: Folder) => { id: string; label: string }[]
  // `parentId` is null to take the folder to the top level.
  onMove: (folder: Folder, parentId: string | null) => void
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
    {
      id: 'move',
      label: labels.moveTo,
      items: [
        {
          id: 'top-level',
          label: labels.topLevel,
          checked: folder.parentId === null,
          onSelect: () => actions.onMove(folder, null),
        },
        ...actions.moveTargets(folder).map((target) => ({
          id: target.id,
          label: target.label,
          checked: folder.parentId === target.id,
          onSelect: () => actions.onMove(folder, target.id),
        })),
      ],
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
