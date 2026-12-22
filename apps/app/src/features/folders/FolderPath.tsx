import { useState } from 'react'
import type { MouseEvent } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import { readableTextColor } from '../colors/colors'
import type { FolderLockState } from '../lock/folderLocked'
import { buildFolderMenuItems } from './folderMenu'
import type { FolderMenuActions, FolderMenuLabels } from './folderMenu'
import { getFolderColor, getFolderInitial } from './folderStyle'
import type { Folder } from './types'

export type FolderPathLabels = FolderMenuLabels & {
  // The name of the bar that shows where the user is ("Folder path").
  path: string
  // The name of the list of folders inside the open folder.
  subfolders: string
  folderOptions: string
  locked: string
  conflict: string
}

export type FolderPathProps = FolderMenuActions & {
  // The open folder and the ones above it, from the top level down to the open one.
  path: Folder[]
  // The folders directly inside the open folder.
  subfolders: Folder[]
  lockStates: Readonly<Record<string, FolderLockState>>
  conflictIds?: ReadonlySet<string>
  onOpen: (folderId: string) => void
  // What to show for a folder without a name.
  unnamed: string
  labels: FolderPathLabels
}

type MenuState = { folder: Folder; x: number; y: number }

const smallButton =
  'flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-accent-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

// Shows where the user is inside the folders (Work > Classes > Physics) and the folders inside the
// open one, as rows. Every folder keeps its menu, opened with the "more" button or a right click.
export function FolderPath({
  path,
  subfolders,
  lockStates,
  conflictIds,
  onOpen,
  unnamed,
  labels,
  ...actions
}: FolderPathProps) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const current = path[path.length - 1]

  function openMenu(event: MouseEvent<HTMLElement>, folder: Folder) {
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    const fromKeyboard = event.type === 'click'
    setMenu({
      folder,
      x: fromKeyboard ? rect.left : event.clientX,
      y: fromKeyboard ? rect.bottom : event.clientY,
    })
  }

  const nameOf = (folder: Folder) => folder.name || unnamed

  return (
    <div className="flex flex-col gap-2">
      <nav aria-label={labels.path} className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 text-sm">
          {path.map((folder) => {
            const isCurrent = folder.id === current?.id
            return (
              <span key={folder.id} className="flex min-w-0 items-center gap-1">
                {isCurrent ? (
                  <span aria-current="page" className="truncate px-1 font-semibold">
                    {nameOf(folder)}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpen(folder.id)}
                    className="truncate rounded px-1 text-ink-muted hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {nameOf(folder)}
                  </button>
                )}
                {isCurrent ? null : (
                  <span aria-hidden="true" className="text-ink-muted">
                    ›
                  </span>
                )}
              </span>
            )
          })}
        </div>
        {current ? (
          <>
            <button
              type="button"
              title={labels.newSubfolder}
              aria-label={labels.newSubfolder}
              onClick={() => actions.onNewSubfolder(current)}
              className={`${smallButton} text-lg leading-none`}
            >
              +
            </button>
            <button
              type="button"
              title={labels.folderOptions}
              aria-label={labels.folderOptions}
              aria-haspopup="menu"
              onClick={(event) => openMenu(event, current)}
              className={`${smallButton} text-lg leading-none`}
            >
              ⋯
            </button>
          </>
        ) : null}
      </nav>

      {subfolders.length > 0 ? (
        <ul aria-label={labels.subfolders} className="flex flex-col gap-1">
          {subfolders.map((folder) => {
            const locked = lockStates[folder.id] === 'locked'
            const inConflict = conflictIds?.has(folder.id) ?? false
            const color = getFolderColor(folder).hex
            const lockedName = locked ? `${nameOf(folder)} (${labels.locked})` : nameOf(folder)
            const name = inConflict ? `${lockedName} (${labels.conflict})` : lockedName
            return (
              <li
                key={folder.id}
                className={`flex items-center gap-1 rounded-lg border bg-surface ${
                  inConflict ? 'border-conflict bg-conflict-soft' : 'border-line'
                }`}
              >
                <button
                  type="button"
                  aria-label={name}
                  onClick={() => onOpen(folder.id)}
                  onContextMenu={(event) => openMenu(event, folder)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: color, color: readableTextColor(color) }}
                    className="flex size-7 shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
                  >
                    {getFolderInitial(folder.name)}
                  </span>
                  <span className="truncate">{nameOf(folder)}</span>
                  {lockStates[folder.id] ? (
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-muted"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d={locked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2'} />
                    </svg>
                  ) : null}
                </button>
                <button
                  type="button"
                  title={labels.folderOptions}
                  aria-label={`${labels.folderOptions}: ${nameOf(folder)}`}
                  aria-haspopup="menu"
                  onClick={(event) => openMenu(event, folder)}
                  className={`${smallButton} text-lg leading-none`}
                >
                  ⋯
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}

      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={
          menu
            ? buildFolderMenuItems(
                menu.folder,
                lockStates[menu.folder.id] ?? 'none',
                labels,
                actions,
              )
            : []
        }
        label={labels.folderOptions}
        onClose={() => setMenu(null)}
      />
    </div>
  )
}
