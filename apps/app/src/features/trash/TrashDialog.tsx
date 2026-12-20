import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { LanguageCode } from '../../i18n/languages'
import type { Note } from '../notes/types'
import { daysLeft } from './retention'

export type TrashLabels = {
  title: string
  hint: string
  empty: string
  untitled: string
  // Shown instead of the title of a note that is in a folder that is locked.
  lockedNote: string
  deletedOn: (date: string) => string
  // Says when it goes for good. `when` is a phrase like "in 5 days" or "tomorrow", already in the
  // language of the app.
  expires: (when: string) => string
  restore: string
  close: string
  deleteForever: string
  deleteForeverTitle: string
  deleteForeverMessage: string
  emptyTrash: string
  emptyTrashTitle: string
  emptyTrashMessage: string
  cancel: string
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
  // The moment taken as now, to count the days left (the clock of the device).
  now: number
  // Delete for good. Both are asked about first.
  onDeleteForever: (noteId: string) => void
  onEmpty: () => void
}

function TrashRow({
  note,
  hidden,
  labels,
  language,
  now,
  onRestore,
  onDeleteForever,
}: {
  note: Note
  hidden: boolean
  labels: TrashLabels
  language: LanguageCode
  now: number
  onRestore: (noteId: string) => void
  onDeleteForever: (noteId: string) => void
}) {
  const titleId = useId()
  const title = hidden ? labels.lockedNote : note.title.trim() || labels.untitled
  const date = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(note.deletedAt ?? note.updatedAt))
  const when = new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
    daysLeft(note.deletedAt ?? note.updatedAt, now),
    'day',
  )
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-raised p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p
          id={titleId}
          className={`truncate text-sm font-medium ${hidden ? 'text-ink-muted' : ''}`}
        >
          {title}
        </p>
        <p className="text-xs text-ink-muted">{labels.deletedOn(date)}</p>
        <p className="text-xs text-ink-muted">{labels.expires(when)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" aria-describedby={titleId} onClick={() => onRestore(note.id)}>
          {labels.restore}
        </Button>
        <Button
          variant="secondary"
          className="text-accent"
          aria-describedby={titleId}
          onClick={() => onDeleteForever(note.id)}
        >
          {labels.deleteForever}
        </Button>
      </div>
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
  now,
  onRestore,
  onDeleteForever,
  onEmpty,
}: TrashDialogProps) {
  // What is waiting for the answer to "are you sure?": one note, or the whole trash.
  const [asking, setAsking] = useState<{ noteId: string } | 'all' | null>(null)
  const close = () => setAsking(null)
  // The name of the note that is about to be deleted for good, so it is clear which one it is.
  const asked =
    asking !== null && asking !== 'all' ? notes?.find((n) => n.id === asking.noteId) : undefined
  const askedName =
    asked === undefined
      ? ''
      : asked.folderId !== null && hiddenFolderIds.has(asked.folderId)
        ? labels.lockedNote
        : asked.title.trim() || labels.untitled

  function confirm() {
    if (asking === 'all') onEmpty()
    else if (asking) onDeleteForever(asking.noteId)
    close()
  }

  return (
    <>
      <Modal
        wide
        open={open}
        onClose={onClose}
        title={labels.title}
        footer={
          <>
            {notes !== undefined && notes.length > 0 ? (
              <Button variant="secondary" className="text-accent" onClick={() => setAsking('all')}>
                {labels.emptyTrash}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onClose}>
              {labels.close}
            </Button>
          </>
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
                  now={now}
                  onRestore={onRestore}
                  onDeleteForever={(noteId) => setAsking({ noteId })}
                />
              ))}
            </ul>
          )}
        </div>
      </Modal>
      <Modal
        open={asking !== null}
        onClose={close}
        title={asking === 'all' ? labels.emptyTrashTitle : labels.deleteForeverTitle}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              {labels.cancel}
            </Button>
            <Button onClick={confirm}>
              {asking === 'all' ? labels.emptyTrash : labels.deleteForever}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">
          {asking === 'all' ? (
            labels.emptyTrashMessage
          ) : (
            <>
              <span dir="auto" className="font-medium text-ink">
                {askedName}
              </span>
              {' — '}
              {labels.deleteForeverMessage}
            </>
          )}
        </p>
      </Modal>
    </>
  )
}
