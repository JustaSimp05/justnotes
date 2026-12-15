import { useState } from 'react'
import type { DragEvent, MouseEvent } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { getDraggedNoteId, isNoteDrag, setDraggedNote } from '../folders/noteDrag'
import type { Folder } from '../folders/types'
import type { Note } from './types'

export type NoteSidebarListLabels = {
  untitled: string
  empty: string
  options: string
  moreOptions: string
  moveToFolder: string
  noFolder: string
  unnamedFolder: string
  deleteNote: string
}

export type NoteSidebarListProps = {
  notes: Note[]
  // The folders a note can be moved to.
  folders: Folder[]
  selectedId: string | null
  labels: NoteSidebarListLabels
  onSelect: (noteId: string) => void
  onMoveToFolder: (noteId: string, folderId: string | null) => void
  onDeleteNote: (noteId: string) => void
  // A note was dropped on another note.
  onDropNoteOnNote: (sourceId: string, targetId: string) => void
}

type OpenMenu = { noteId: string; x: number; y: number }

export function NoteSidebarList({
  notes,
  folders,
  selectedId,
  labels,
  onSelect,
  onMoveToFolder,
  onDeleteNote,
  onDropNoteOnNote,
}: NoteSidebarListProps) {
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

  const menuNote = menu ? notes.find((note) => note.id === menu.noteId) : undefined

  function buildItems(note: Note): MenuItem[] {
    return [
      {
        id: 'move',
        label: labels.moveToFolder,
        items: [
          {
            id: 'no-folder',
            label: labels.noFolder,
            checked: note.folderId === null,
            onSelect: () => onMoveToFolder(note.id, null),
          },
          ...folders.map((folder) => ({
            id: folder.id,
            label: folder.name.trim() === '' ? labels.unnamedFolder : folder.name,
            checked: note.folderId === folder.id,
            onSelect: () => onMoveToFolder(note.id, folder.id),
          })),
        ],
      },
      {
        id: 'delete',
        label: labels.deleteNote,
        danger: true,
        separatorBefore: true,
        onSelect: () => onDeleteNote(note.id),
      },
    ]
  }

  // Right click, the menu key or Shift+F10 on a note.
  function openAtPointer(note: Note, event: MouseEvent<HTMLElement>) {
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    const fromKeyboard = event.clientX === 0 && event.clientY === 0
    setMenu({
      noteId: note.id,
      x: fromKeyboard ? rect.left + 16 : event.clientX,
      y: fromKeyboard ? rect.bottom : event.clientY,
    })
  }

  // The "more options" button, for touch screens and keyboards.
  function openFromButton(note: Note, event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu({ noteId: note.id, x: rect.left, y: rect.bottom + 4 })
  }

  function handleDragStart(note: Note, event: DragEvent<HTMLLIElement>) {
    setDraggedNote(event.dataTransfer, note.id)
    setDraggingId(note.id)
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDropTargetId(null)
  }

  function handleDragOver(note: Note, event: DragEvent<HTMLLIElement>) {
    if (!isNoteDrag(event.dataTransfer) || draggingId === note.id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDropTargetId(note.id)
  }

  function handleDragLeave(note: Note, event: DragEvent<HTMLLIElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropTargetId((current) => (current === note.id ? null : current))
  }

  function handleDrop(note: Note, event: DragEvent<HTMLLIElement>) {
    const sourceId = getDraggedNoteId(event.dataTransfer)
    setDropTargetId(null)
    setDraggingId(null)
    if (sourceId === null) return
    event.preventDefault()
    if (sourceId !== note.id) onDropNoteOnNote(sourceId, note.id)
  }

  if (notes.length === 0) {
    return <p className="px-2 py-3 text-sm text-ink-muted">{labels.empty}</p>
  }

  return (
    <>
      <ul className="flex flex-col gap-1">
        {notes.map((note) => {
          const selected = note.id === selectedId
          const title = note.title.trim() === '' ? labels.untitled : note.title
          return (
            <li
              key={note.id}
              draggable
              onDragStart={(event) => handleDragStart(note, event)}
              onDragEnd={handleDragEnd}
              onDragOver={(event) => handleDragOver(note, event)}
              onDragLeave={(event) => handleDragLeave(note, event)}
              onDrop={(event) => handleDrop(note, event)}
              onContextMenu={(event) => openAtPointer(note, event)}
              className={`flex items-center rounded-lg transition-colors ${
                selected ? 'bg-accent-soft' : 'hover:bg-accent-soft/60'
              } ${draggingId === note.id ? 'opacity-50' : ''} ${
                dropTargetId === note.id ? 'outline-2 outline-accent' : ''
              }`}
            >
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(note.id)}
                className="min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-start text-sm text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent"
              >
                {title}
              </button>
              <button
                type="button"
                aria-label={labels.moreOptions}
                aria-haspopup="menu"
                onClick={(event) => openFromButton(note, event)}
                className="me-1 flex size-7 shrink-0 items-center justify-center rounded-md text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span aria-hidden="true">⋯</span>
              </button>
            </li>
          )
        })}
      </ul>

      <ContextMenu
        open={menu !== null && menuNote !== undefined}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuNote ? buildItems(menuNote) : []}
        label={labels.options}
        onClose={() => setMenu(null)}
      />
    </>
  )
}
