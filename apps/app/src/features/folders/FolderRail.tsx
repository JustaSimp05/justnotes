import { useState } from 'react'
import type { DragEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { readableTextColor } from '../colors/colors'
import { ScheduleIcon } from '../schedules/ScheduleIcon'
import { getFolderColor, getFolderInitial } from './folderStyle'
import type { FolderLockState } from '../lock/folderLocked'
import { getDraggedNoteId, isNoteDrag } from './noteDrag'
import type { Folder } from './types'

export type FolderRailLabels = {
  label: string
  allNotes: string
  newFolder: string
  folderOptions: string
  rename: string
  delete: string
  setPin: string
  changePin: string
  removePin: string
  lockNow: string
  // Said about a folder whose notes are hidden until its PIN is given.
  locked: string
  // Said about a folder that was changed on two devices and waits for the user to decide.
  conflict: string
  // The menu item that opens the window to choose the color of a folder.
  changeColor: string
}

export type FolderRailProps = {
  folders: Folder[]
  // null means "all notes".
  selectedId: string | null
  onSelect: (folderId: string | null) => void
  onCreate: () => void
  onRename: (folder: Folder) => void
  onDelete: (folder: Folder) => void
  // Asks for the window where the color of the folder is chosen.
  onChangeColor: (folder: Folder) => void
  // The PIN of each folder that has one. A folder that is not here has no PIN.
  lockStates: Readonly<Record<string, FolderLockState>>
  // The folders in conflict, marked in yellow.
  conflictIds?: ReadonlySet<string>
  onSetPin: (folder: Folder) => void
  onChangePin: (folder: Folder) => void
  onRemovePin: (folder: Folder) => void
  onLockNow: (folder: Folder) => void
  // folderId is null when a note is dropped on "all notes" (it leaves its folder).
  onDropNote: (folderId: string | null, noteId: string) => void
  // The button of the schedules, above the home button.
  schedules?: { label: string; active: boolean; onOpen: () => void }
  // Shown at the bottom of the rail, below the folders (the settings button).
  footer?: ReactNode
  labels: FolderRailLabels
}

type MenuState = {
  folder: Folder
  x: number
  y: number
}

const HOME_KEY = '__all-notes__'

const tileStyles =
  'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function FolderRail({
  folders,
  selectedId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onChangeColor,
  lockStates,
  conflictIds,
  onSetPin,
  onChangePin,
  onRemovePin,
  onLockNow,
  onDropNote,
  schedules,
  footer,
  labels,
}: FolderRailProps) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [dropKey, setDropKey] = useState<string | null>(null)

  // Lets a tile receive a note dragged from the list.
  function dropHandlers(targetId: string | null, key: string) {
    return {
      onDragEnter(event: DragEvent<HTMLButtonElement>) {
        if (!isNoteDrag(event.dataTransfer)) return
        event.preventDefault()
        setDropKey(key)
      },
      onDragOver(event: DragEvent<HTMLButtonElement>) {
        if (!isNoteDrag(event.dataTransfer)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setDropKey(key)
      },
      onDragLeave(event: DragEvent<HTMLButtonElement>) {
        // Moving over a child of the tile also fires dragleave; ignore it.
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setDropKey((current) => (current === key ? null : current))
      },
      onDrop(event: DragEvent<HTMLButtonElement>) {
        setDropKey(null)
        const noteId = getDraggedNoteId(event.dataTransfer)
        if (!isNoteDrag(event.dataTransfer) || noteId === null) return
        event.preventDefault()
        onDropNote(targetId, noteId)
      },
    }
  }

  function handleContextMenu(event: MouseEvent<HTMLButtonElement>, folder: Folder) {
    event.preventDefault()
    setMenu({ folder, x: event.clientX, y: event.clientY })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, folder: Folder) {
    const isMenuKey = event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
    if (!isMenuKey) return
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu({ folder, x: rect.right, y: rect.top })
  }

  function buildMenuItems(folder: Folder): MenuItem[] {
    const lock = lockStates[folder.id] ?? 'none'
    const lockItems: MenuItem[] =
      lock === 'none'
        ? [{ id: 'set-pin', label: labels.setPin, onSelect: () => onSetPin(folder) }]
        : [
            { id: 'change-pin', label: labels.changePin, onSelect: () => onChangePin(folder) },
            { id: 'remove-pin', label: labels.removePin, onSelect: () => onRemovePin(folder) },
            ...(lock === 'unlocked'
              ? [{ id: 'lock-now', label: labels.lockNow, onSelect: () => onLockNow(folder) }]
              : []),
          ]
    return [
      { id: 'rename', label: labels.rename, onSelect: () => onRename(folder) },
      ...lockItems.map((item, index) => ({ ...item, separatorBefore: index === 0 })),
      {
        id: 'color',
        label: labels.changeColor,
        separatorBefore: true,
        onSelect: () => onChangeColor(folder),
      },
      {
        id: 'delete',
        label: labels.delete,
        danger: true,
        separatorBefore: true,
        onSelect: () => onDelete(folder),
      },
    ]
  }

  // While the schedules are open, no folder is the one that is open.
  const schedulesOpen = schedules?.active ?? false
  const allSelected = selectedId === null && !schedulesOpen

  return (
    <nav
      aria-label={labels.label}
      className="flex w-16 shrink-0 flex-col items-center gap-2 overflow-y-auto py-3"
    >
      {schedules ? (
        <button
          type="button"
          title={schedules.label}
          aria-label={schedules.label}
          aria-current={schedulesOpen ? 'true' : undefined}
          onClick={schedules.onOpen}
          className={`${tileStyles} ${
            schedulesOpen
              ? 'bg-accent text-on-accent'
              : 'border border-line bg-surface text-ink hover:bg-accent-soft'
          }`}
        >
          <ScheduleIcon />
        </button>
      ) : null}

      <button
        type="button"
        title={labels.allNotes}
        aria-label={labels.allNotes}
        aria-current={allSelected ? 'true' : undefined}
        onClick={() => onSelect(null)}
        {...dropHandlers(null, HOME_KEY)}
        className={`${tileStyles} ${
          allSelected
            ? 'bg-accent text-on-accent'
            : 'border border-line bg-surface text-ink hover:bg-accent-soft'
        } ${dropKey === HOME_KEY ? 'scale-110 brightness-110' : ''}`}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5 10.5V20h14v-9.5" />
        </svg>
      </button>

      <div aria-hidden="true" className="h-px w-8 shrink-0 bg-line" />

      {folders.map((folder) => {
        const selected = folder.id === selectedId && !schedulesOpen
        const locked = lockStates[folder.id] === 'locked'
        const inConflict = conflictIds?.has(folder.id) ?? false
        const color = getFolderColor(folder).hex
        const lockedName = locked ? `${folder.name} (${labels.locked})` : folder.name
        const name = inConflict ? `${lockedName} (${labels.conflict})` : lockedName
        return (
          <button
            key={folder.id}
            type="button"
            title={name}
            aria-label={name}
            aria-current={selected ? 'true' : undefined}
            onClick={() => onSelect(folder.id)}
            onContextMenu={(event) => handleContextMenu(event, folder)}
            onKeyDown={(event) => handleKeyDown(event, folder)}
            {...dropHandlers(folder.id, folder.id)}
            style={{ backgroundColor: color }}
            className={`${tileStyles} relative ${
              selected
                ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface-raised'
                : inConflict
                  ? 'ring-2 ring-conflict ring-offset-2 ring-offset-surface-raised'
                  : ''
            } ${dropKey === folder.id ? 'scale-110 brightness-110' : ''}`}
          >
            <span
              aria-hidden="true"
              style={{ color: readableTextColor(color) }}
              className="text-lg font-semibold"
            >
              {getFolderInitial(folder.name)}
            </span>
            {lockStates[folder.id] ? <LockBadge open={!locked} /> : null}
            {inConflict ? (
              <span
                aria-hidden="true"
                className="absolute -end-1 -top-1 size-3.5 rounded-full border-2 border-surface bg-conflict"
              />
            ) : null}
          </button>
        )
      })}

      <button
        type="button"
        title={labels.newFolder}
        aria-label={labels.newFolder}
        onClick={() => onCreate()}
        className={`${tileStyles} border-2 border-dashed border-line text-2xl leading-none text-ink-muted hover:border-accent hover:text-accent`}
      >
        +
      </button>

      {footer ? <div className="mt-auto flex flex-col items-center pt-2">{footer}</div> : null}

      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menu ? buildMenuItems(menu.folder) : []}
        label={labels.folderOptions}
        onClose={() => setMenu(null)}
      />
    </nav>
  )
}

// A small padlock on the corner of the tile of a folder that has a PIN: closed while its notes are
// hidden, open once the PIN was given.
function LockBadge({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="absolute -end-1 -bottom-1 flex size-5 items-center justify-center rounded-full border border-line bg-surface text-ink"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d={open ? 'M8 11V7a4 4 0 0 1 7.5-2' : 'M8 11V7a4 4 0 0 1 8 0v4'} />
      </svg>
    </span>
  )
}
