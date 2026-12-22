import { useLiveQuery } from 'dexie-react-hooks'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { removeNoteSubject, setNoteSubject } from './operations'
import { getNoteSubject } from './storage'
import { useSubjectGroups } from './useSubjectGroups'

export type SubjectLinkLabels = {
  // The option in the menu of a note, and the title of the window.
  menu: string
  // Said when there are no subjects yet.
  none: string
  remove: string
  close: string
}

// Chooses the subject of a note.
export function SubjectLinkDialog({
  noteId,
  labels,
  onClose,
}: {
  noteId: string
  labels: SubjectLinkLabels
  onClose: () => void
}) {
  const groups = useSubjectGroups()
  const link = useLiveQuery(() => getNoteSubject(noteId), [noteId])
  const linked = link && link.deletedAt === null ? link.subjectId : null
  // A subject that was deleted leaves the note without one.
  const inSubject = groups?.some((group) =>
    group.subjects.some((subject) => linked !== null && subject.ids.includes(linked)),
  )

  return (
    <Modal
      open
      scroll
      onClose={onClose}
      title={labels.menu}
      footer={
        <>
          {inSubject ? (
            <Button
              variant="secondary"
              onClick={() => void removeNoteSubject(noteId).then(onClose)}
            >
              {labels.remove}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {labels.close}
          </Button>
        </>
      }
    >
      {groups?.length === 0 ? <p className="text-sm text-ink-muted">{labels.none}</p> : null}
      {groups?.map((group) => (
        <div key={group.scheduleId} role="group" aria-label={group.scheduleName}>
          <p dir="auto" className="py-1 text-xs font-semibold text-ink-muted">
            {group.scheduleName}
          </p>
          {group.subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              aria-pressed={linked !== null && subject.ids.includes(linked)}
              onClick={() => void setNoteSubject(noteId, subject.id).then(onClose)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-start text-ink hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold"
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: subject.color }}
              />
              <span dir="auto">{subject.name}</span>
            </button>
          ))}
        </div>
      ))}
    </Modal>
  )
}
