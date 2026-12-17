import { useId } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { LanguageCode } from '../../i18n/languages'
import type { Note } from '../notes/types'

export type TrashLabels = {
  title: string
  hint: string
  empty: string
  untitled: string
  // Shown instead of the title of a note that is in a folder that is locked.
  lockedNote: string
  deletedOn: (date: string) => string
  restore: string
  close: string
}

export type TrashDialogProps = {
  open: boolean
  onClose: () => void
  // The notes in the trash, the ones deleted last first. undefined while they load.
  notes: Note[] | undefined
  // The folders that are locked: the notes inside keep their title hidden.
  hiddenFolderIds: ReadonlySet<string>
  labels: TrashLabels
  language: LanguageCode
  onRestore: (noteId: string) => void
}

function TrashRow({
  note,
  hidden,
  labels,
  language,
  onRestore,
}: {
  note: Note
  hidden: boolean
  labels: TrashLabels
  language: LanguageCode
  onRestore: (noteId: string) => void
}) {
  const titleId = useId()
  const title = hidden ? labels.lockedNote : note.title.trim() || labels.untitled
  const date = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(note.deletedAt ?? note.updatedAt))
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-surface-raised p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p
          id={titleId}
          className={`truncate text-sm font-medium ${hidden ? 'text-ink-muted' : ''}`}
        >
          {title}
        </p>
        <p className="text-xs text-ink-muted">{labels.deletedOn(date)}</p>
      </div>
      <Button variant="secondary" aria-describedby={titleId} onClick={() => onRestore(note.id)}>
        {labels.restore}
      </Button>
    </li>
  )
}

// The notes that were deleted, with a button to bring each one back (with its pictures). It is a
// window over the app, so the deleted notes cannot be opened or edited by mistake.
export function TrashDialog({
  open,
  onClose,
  notes,
  hiddenFolderIds,
  labels,
  language,
  onRestore,
}: TrashDialogProps) {
  return (
    <Modal
      wide
      open={open}
      onClose={onClose}
      title={labels.title}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {labels.close}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-muted">{labels.hint}</p>
        {notes === undefined ? null : notes.length === 0 ? (
          <p role="status" className="py-6 text-center text-ink-muted">
            {labels.empty}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {notes.map((note) => (
              <TrashRow
                key={note.id}
                note={note}
                hidden={note.folderId !== null && hiddenFolderIds.has(note.folderId)}
                labels={labels}
                language={language}
                onRestore={onRestore}
              />
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}
