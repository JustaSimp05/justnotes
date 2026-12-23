import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useSetting } from '../settings/useSettings'
import { removeNoteSubject, setNoteSubject } from './operations'
import { getNoteSubject } from './storage'
import { matchSubjects } from './subjectGroups'
import { useSubjectGroups } from './useSubjectGroups'

export type SubjectLinkLabels = {
  // The option in the menu of a note, and the title of the window.
  menu: string
  // Said when there are no subjects yet.
  none: string
  remove: string
  close: string
  search: string
  noMatch: string
  // Shows the subjects of the schedules that are not the current one.
  showRest: string
}

// Chooses the subject of a note, or of several at once.
export function SubjectLinkDialog({
  noteIds,
  labels,
  onClose,
}: {
  noteIds: readonly string[]
  labels: SubjectLinkLabels
  onClose: () => void
}) {
  const groups = useSubjectGroups()
  const [currentId] = useSetting('currentScheduleId')
  const [showRest, setShowRest] = useState(false)
  const [query, setQuery] = useState('')
  // With a current schedule only its subjects are offered, unless the rest are asked for.
  const current = groups?.find((group) => group.scheduleId === currentId)
  const offered = current && !showRest ? [current] : (groups ?? [])
  // The current one goes first when all are shown.
  const shown = matchSubjects(offered, query).sort(
    (a, b) => Number(b.scheduleId === currentId) - Number(a.scheduleId === currentId),
  )
  const links = useLiveQuery(
    () => Promise.all(noteIds.map((id) => getNoteSubject(id))),
    [noteIds.join()],
  )
  const linkedIds = (links ?? []).flatMap((link) =>
    link && link.deletedAt === null ? [link.subjectId] : [],
  )
  const all = groups?.flatMap((group) => group.subjects) ?? []
  // A subject that was deleted leaves the note without one.
  const inSubject = all.some((subject) => linkedIds.some((id) => subject.ids.includes(id)))
  // Marked only when every note is in it.
  const shared = (ids: string[]) =>
    linkedIds.length === noteIds.length && linkedIds.every((id) => ids.includes(id))

  async function apply(change: (noteId: string) => Promise<unknown>) {
    for (const id of noteIds) await change(id)
    onClose()
  }

  return (
    <Modal
      open
      scroll
      onClose={onClose}
      title={labels.menu}
      footer={
        <>
          {inSubject ? (
            <Button variant="secondary" onClick={() => void apply(removeNoteSubject)}>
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
      {groups && groups.length > 0 ? (
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={labels.search}
          placeholder={labels.search}
          className="mb-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent"
        />
      ) : null}
      {current && groups && groups.length > 1 ? (
        <label className="mb-2 flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={showRest}
            onChange={(event) => setShowRest(event.target.checked)}
            className="size-4 accent-accent"
          />
          {labels.showRest}
        </label>
      ) : null}
      {query.trim() !== '' && shown.length === 0 ? (
        <p className="text-sm text-ink-muted">{labels.noMatch}</p>
      ) : null}
      {shown.map((group) => (
        <div key={group.scheduleId} role="group" aria-label={group.scheduleName}>
          <p dir="auto" className="py-1 text-xs font-semibold text-ink-muted">
            {group.scheduleName}
          </p>
          {group.subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              aria-pressed={shared(subject.ids)}
              onClick={() => void apply((noteId) => setNoteSubject(noteId, subject.id))}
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
