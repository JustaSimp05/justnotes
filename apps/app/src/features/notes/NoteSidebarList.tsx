import { memo, useState } from 'react'
import type { DragEvent, MouseEvent } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { getDraggedNoteId, isNoteDrag, setDraggedNote } from '../folders/noteDrag'
import type { Folder } from '../folders/types'
import { getTagColor } from '../tags/tagStyle'
import type { Tag } from '../tags/types'
import type { LanguageCode } from '../../i18n/languages'
import { contentToPlainText } from '../editor/content'
import { Highlighted } from '../search/Highlighted'
import { matchSnippet } from '../search/search'
import { formatNoteDate, notePreview } from './noteOrder'
import { useHoldToReorder } from './useHoldToReorder'
import type { Note } from './types'
import { SelectionBar } from './SelectionBar'
import { useNow } from './useNow'

export type NoteSidebarListLabels = {
  untitled: string
  empty: string
  options: string
  moreOptions: string
  moveToFolder: string
  noFolder: string
  unnamedFolder: string
  deleteNote: string
  // Chooses the subject of a note.
  linkSubject: string
  // Selecting several notes to act on all of them.
  select: string
  selectAll: string
  cancelSelection: string
  selectedCount: (count: number) => string
  deleteSelectedMessage: (count: number) => string
  // The export options of a note.
  exportMarkdown: string
  share: string
  exportPdf: string
  // Pin a note to the top of its folder, take the pin off, and what a pinned note says.
  pin: string
  unpin: string
  pinned: string
  // Move a pinned note one place up or down among the pinned ones.
  moveUp: string
  moveDown: string
  // Said about a note that was changed on two devices and waits for the user to decide.
  conflict: string
}

// Shows, under the title of each note, its date and the start of its text.
export type NoteListPreview = {
  // The date to show: the one the list is sorted by, or the last edit.
  dateField: 'updatedAt' | 'createdAt'
  language: LanguageCode
}

export type NoteSidebarListProps = {
  // Several notes at once. Without `onDeleteNotes` they cannot be selected.
  onDeleteNotes?: (noteIds: string[]) => void
  onLinkSubjects?: (noteIds: string[]) => void
  // Opens the window to choose the subject of a note. Without it the menu has no such entry.
  onLinkSubject?: (noteId: string) => void
  notes: Note[]
  // The folders a note can be moved to.
  folders: Folder[]
  selectedId: string | null
  // The notes in conflict, shown in yellow.
  conflictIds?: ReadonlySet<string>
  labels: NoteSidebarListLabels
  // Without it, each note shows only its title.
  preview?: NoteListPreview
  // Shows the folder of each note under its title (for lists that mix folders, like a search).
  showFolder?: boolean
  // The words of a search (as parseQuery gives them): they are marked in the titles, and each note
  // shows the part of its text where they are.
  highlight?: readonly string[]
  // Whether each note shows the part of its text where the words are. Off for a search that
  // looks only at the titles.
  snippets?: boolean
  // Every tag that exists: the tags of each note are shown under its title.
  tags?: readonly Tag[]
  // The notes that are pinned, to mark them. Without it nothing is marked.
  pinnedIds?: ReadonlySet<string>
  // Pins or unpins a note. Without it the menu has no pin entry.
  onTogglePin?: (noteId: string, pinned: boolean) => void
  // Moves a pinned note to the place `toIndex` among the pinned notes of the list.
  onReorderPinned?: (noteId: string, toIndex: number) => void
  onSelect: (noteId: string) => void
  onMoveToFolder: (noteId: string, folderId: string | null) => void
  onDeleteNote: (noteId: string) => void
  // Export a note without opening it. Without them the menu has no export entries.
  onExportMarkdown?: (noteId: string) => void
  onShareNote?: (noteId: string) => void
  onExportPdf?: (noteId: string) => void
  // A note was dropped on another note.
  onDropNoteOnNote: (sourceId: string, targetId: string) => void
}

// The most tags a note shows in the list; the rest are counted.
const MAX_LIST_TAGS = 3

type NoteRowTextProps = {
  title: string
  content: string
  untitled: string
  // Said about a note in conflict, or null when it is not in one.
  conflictLabel: string | null
  // What the pin before the title says, or null when the note is not pinned.
  pinnedLabel: string | null
  // The date of the preview, or null when the list shows only titles.
  date: string | null
  // The words of the search, joined with a space (they never have one).
  highlight: string
  snippets: boolean
  folderName: string | null
  tags: Tag[]
}

function sameRow(a: NoteRowTextProps, b: NoteRowTextProps): boolean {
  return (Object.keys(a) as (keyof NoteRowTextProps)[]).every((key) =>
    key === 'tags'
      ? a.tags.length === b.tags.length && a.tags.every((tag, i) => tag === b.tags[i])
      : a[key] === b[key],
  )
}

// The text of one note of the list. It is only drawn again when something it shows changed: while
// a note is being typed, the others are left as they are, however many there are.
const NoteRowText = memo(function NoteRowText({
  title: rawTitle,
  content,
  untitled,
  conflictLabel,
  pinnedLabel,
  date,
  highlight: words,
  snippets,
  folderName,
  tags,
}: NoteRowTextProps) {
  const highlight = words === '' ? [] : words.split(' ')
  const empty = rawTitle.trim() === ''
  const titleView = empty ? untitled : <Highlighted text={rawTitle} terms={highlight} />
  const snippet =
    snippets && highlight.length > 0 ? matchSnippet(contentToPlainText(content), highlight) : null
  const pinMark =
    pinnedLabel === null ? null : (
      <span
        role="img"
        aria-label={pinnedLabel}
        className="me-1 inline-block align-middle text-accent"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="currentColor">
          <path d="M16 3a1 1 0 0 1 .7 1.7L15.4 6l1.6 5.2 1.4 1.4a1 1 0 0 1-.7 1.7H13v6l-1 1-1-1v-6H6.3a1 1 0 0 1-.7-1.7L7 11.2 8.6 6 7.3 4.7A1 1 0 0 1 8 3h8z" />
        </svg>
      </span>
    )
  return (
    <>
      {date !== null ? (
        <>
          <span className="block truncate font-medium">
            {pinMark}
            {titleView}
          </span>
          <span className="flex gap-2 text-xs text-ink-muted">
            <span className="shrink-0">{date}</span>
            <span dir="auto" className="truncate">
              {snippet ? (
                <Highlighted text="" terms={highlight} segments={snippet} />
              ) : (
                notePreview(content)
              )}
            </span>
          </span>
        </>
      ) : (
        <>
          <span className="block truncate">
            {pinMark}
            {titleView}
          </span>
          {snippet ? (
            <span dir="auto" className="block truncate text-xs text-ink-muted">
              <Highlighted text="" terms={highlight} segments={snippet} />
            </span>
          ) : null}
        </>
      )}
      {folderName !== null ? (
        <span dir="auto" className="block truncate text-xs text-ink-muted">
          {folderName}
        </span>
      ) : null}
      {tags.length > 0 ? (
        <span className="mt-1 flex flex-wrap items-center gap-1">
          {tags.slice(0, MAX_LIST_TAGS).map((tag) => (
            <span
              key={tag.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-line px-1.5 text-xs text-ink-muted"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: getTagColor(tag) }}
                className="size-2 shrink-0 rounded-full"
              />
              <span dir="auto" className="truncate">
                {tag.name}
              </span>
            </span>
          ))}
          {tags.length > MAX_LIST_TAGS ? (
            <span className="text-xs text-ink-muted">+{tags.length - MAX_LIST_TAGS}</span>
          ) : null}
        </span>
      ) : null}
      {conflictLabel !== null ? (
        <span className="mt-1 inline-block rounded border border-conflict bg-conflict-soft px-1.5 text-xs font-medium">
          {conflictLabel}
        </span>
      ) : null}
    </>
  )
}, sameRow)

type OpenMenu = { noteId: string; x: number; y: number }

export function NoteSidebarList({
  notes,
  folders,
  selectedId,
  conflictIds,
  labels,
  preview,
  showFolder = false,
  highlight = [],
  snippets = true,
  tags = [],
  pinnedIds,
  onTogglePin,
  onReorderPinned,
  onSelect,
  onMoveToFolder,
  onDeleteNote,
  onExportMarkdown,
  onShareNote,
  onExportPdf,
  onDropNoteOnNote,
  onLinkSubject,
  onDeleteNotes,
  onLinkSubjects,
}: NoteSidebarListProps) {
  const now = useNow()
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  // The notes marked to act on all of them, or null when not selecting.
  const [marked, setMarked] = useState<ReadonlySet<string> | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

  const folderNames = new Map(
    folders.map((folder) => [
      folder.id,
      folder.name.trim() === '' ? labels.unnamedFolder : folder.name,
    ]),
  )
  const tagsById = new Map(tags.map((tag) => [tag.id, tag]))
  // The pinned notes in the order shown: the only ones that can be moved, and only among them.
  const pinnedOrder = pinnedIds ? notes.filter((n) => pinnedIds.has(n.id)).map((n) => n.id) : []
  const reorder = useHoldToReorder({
    ids: pinnedOrder,
    onMove: (noteId, toIndex) => onReorderPinned?.(noteId, toIndex),
  })
  const menuNote = menu ? notes.find((note) => note.id === menu.noteId) : undefined

  // The tags of a note, the ones that still exist, in the order the note has them.
  function noteTags(note: Note): Tag[] {
    return note.tagIds.flatMap((id) => {
      const tag = tagsById.get(id)
      return tag ? [tag] : []
    })
  }

  // Only what is shown is acted on: a filter may have hidden a note that was marked.
  const markedIds = notes.filter((note) => marked?.has(note.id)).map((note) => note.id)

  function toggleMarked(noteId: string) {
    const next = new Set(marked)
    if (!next.delete(noteId)) next.add(noteId)
    setMarked(next)
  }

  function buildItems(note: Note): MenuItem[] {
    const pinned = pinnedIds?.has(note.id) ?? false
    const place = pinnedOrder.indexOf(note.id)
    return [
      ...(onDeleteNotes
        ? [{ id: 'select', label: labels.select, onSelect: () => setMarked(new Set([note.id])) }]
        : []),
      ...(onTogglePin
        ? [
            {
              id: 'pin',
              label: pinned ? labels.unpin : labels.pin,
              onSelect: () => onTogglePin(note.id, pinned),
            },
          ]
        : []),
      ...(pinned && onReorderPinned && place > 0
        ? [
            {
              id: 'move-up',
              label: labels.moveUp,
              onSelect: () => onReorderPinned(note.id, place - 1),
            },
          ]
        : []),
      ...(pinned && onReorderPinned && place < pinnedOrder.length - 1
        ? [
            {
              id: 'move-down',
              label: labels.moveDown,
              onSelect: () => onReorderPinned(note.id, place + 1),
            },
          ]
        : []),
      ...(onLinkSubject
        ? [{ id: 'subject', label: labels.linkSubject, onSelect: () => onLinkSubject(note.id) }]
        : []),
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
      ...(onShareNote
        ? [{ id: 'share', label: labels.share, onSelect: () => onShareNote(note.id) }]
        : []),
      ...(onExportMarkdown
        ? [
            {
              id: 'export-markdown',
              label: labels.exportMarkdown,
              separatorBefore: true,
              onSelect: () => onExportMarkdown(note.id),
            },
          ]
        : []),
      ...(onExportPdf
        ? [
            {
              id: 'export-pdf',
              label: labels.exportPdf,
              onSelect: () => onExportPdf(note.id),
            },
          ]
        : []),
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
    if (marked) return
    // A long press that moves a pinned note is not a request for the menu.
    if (reorder.shouldBlockMenu()) return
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
      {marked && onDeleteNotes ? (
        <SelectionBar
          count={markedIds.length}
          labels={labels}
          folders={[
            { id: null, name: labels.noFolder },
            ...folders.map((folder) => ({ id: folder.id, name: folderNames.get(folder.id) ?? '' })),
          ]}
          onSelectAll={() => setMarked(new Set(notes.map((note) => note.id)))}
          onCancel={() => setMarked(null)}
          onMove={(folderId) => {
            for (const noteId of markedIds) onMoveToFolder(noteId, folderId)
            setMarked(null)
          }}
          onLinkSubject={onLinkSubjects ? () => onLinkSubjects(markedIds) : undefined}
          onDelete={() => onDeleteNotes(markedIds)}
        />
      ) : onDeleteNotes ? (
        <button
          type="button"
          onClick={() => setMarked(new Set())}
          className="self-end rounded-md px-2 py-1 text-xs text-ink-muted outline-none hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
        >
          {labels.select}
        </button>
      ) : null}
      <ul className="flex flex-col gap-1">
        {notes.map((note) => {
          const selected = note.id === selectedId
          const inConflict = conflictIds?.has(note.id) ?? false
          // A pinned note is moved by holding it, so it is not dragged to a folder the usual way.
          const movable =
            !marked && onReorderPinned !== undefined && (pinnedIds?.has(note.id) ?? false)
          const isMarked = marked?.has(note.id) ?? false
          const moving = reorder.active?.noteId === note.id
          const movingOver =
            reorder.active !== null && !moving && pinnedOrder[reorder.active.toIndex] === note.id
          return (
            <li
              key={note.id}
              ref={movable ? (element) => reorder.register(note.id, element) : undefined}
              {...(movable ? reorder.bind(note.id) : {})}
              onClickCapture={(event) => {
                if (movable && reorder.shouldIgnoreClick()) {
                  event.stopPropagation()
                  event.preventDefault()
                }
              }}
              draggable={!movable && !marked}
              onDragStart={(event) => handleDragStart(note, event)}
              onDragEnd={handleDragEnd}
              onDragOver={(event) => handleDragOver(note, event)}
              onDragLeave={(event) => handleDragLeave(note, event)}
              onDrop={(event) => handleDrop(note, event)}
              onContextMenu={(event) => openAtPointer(note, event)}
              className={`flex items-center rounded-lg transition-colors ${
                inConflict
                  ? 'border-s-4 border-conflict bg-conflict-soft'
                  : selected
                    ? 'bg-accent-soft'
                    : 'hover:bg-accent-soft/60'
              } ${draggingId === note.id || moving ? 'opacity-50' : ''} ${
                dropTargetId === note.id || movingOver ? 'outline-2 outline-accent' : ''
              } ${movable ? 'select-none' : ''} ${moving ? 'cursor-grabbing' : ''}`}
            >
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                aria-pressed={marked ? isMarked : undefined}
                onClick={() => (marked ? toggleMarked(note.id) : onSelect(note.id))}
                className="min-w-0 flex-1 rounded-lg px-3 py-2 text-start text-sm text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent"
              >
                {marked ? (
                  <span
                    aria-hidden="true"
                    className={`float-start me-2 flex size-4 items-center justify-center rounded border text-xs ${
                      isMarked ? 'border-accent bg-accent text-on-accent' : 'border-line'
                    }`}
                  >
                    {isMarked ? '✓' : ''}
                  </span>
                ) : null}
                <NoteRowText
                  title={note.title}
                  content={note.content}
                  untitled={labels.untitled}
                  conflictLabel={inConflict ? labels.conflict : null}
                  pinnedLabel={pinnedIds?.has(note.id) ? labels.pinned : null}
                  date={
                    preview ? formatNoteDate(note[preview.dateField], now, preview.language) : null
                  }
                  highlight={highlight.join(' ')}
                  snippets={snippets}
                  folderName={
                    showFolder && note.folderId !== null
                      ? (folderNames.get(note.folderId) ?? null)
                      : null
                  }
                  tags={noteTags(note)}
                />
              </button>
              <button
                type="button"
                hidden={marked !== null}
                aria-label={labels.moreOptions}
                aria-haspopup="menu"
                data-no-reorder
                onClick={(event) => openFromButton(note, event)}
                className="me-1 flex size-7 [&[hidden]]:hidden shrink-0 items-center justify-center rounded-md text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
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
