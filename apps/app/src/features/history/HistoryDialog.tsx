import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useLanguage } from '../settings/useSettings'
import { noteToShareText } from '../share/shareText'
import { listNoteVersions, restoreVersion } from './operations'
import type { NoteVersion } from './types'

export type HistoryLabels = {
  // The option in the menu of a note, and the title of the window.
  menu: string
  // Said while the note has no earlier versions.
  none: string
  // Says that going back loses nothing.
  hint: string
  restore: string
  back: string
  close: string
}

// The earlier versions of a note: they are listed by date, one is opened to read it, and it can be
// put back.
export function HistoryDialog({
  noteId,
  labels,
  onClose,
  onRestored,
}: {
  noteId: string
  labels: HistoryLabels
  onClose: () => void
  // The note as it is after going back to a version.
  onRestored: (updatedAt: number) => void
}) {
  const language = useLanguage()
  const versions = useLiveQuery(() => listNoteVersions(noteId), [noteId])
  const [open, setOpen] = useState<NoteVersion | null>(null)
  const date = (version: NoteVersion) =>
    new Date(version.savedAt).toLocaleString(language, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  async function restore(version: NoteVersion) {
    const restored = await restoreVersion(version.id)
    if (restored) onRestored(restored.updatedAt)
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
          {open ? (
            <>
              <Button variant="ghost" onClick={() => setOpen(null)}>
                {labels.back}
              </Button>
              <Button onClick={() => void restore(open)}>{labels.restore}</Button>
            </>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {labels.close}
          </Button>
        </>
      }
    >
      {open ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-ink-muted">{date(open)}</p>
          <p dir="auto" className="whitespace-pre-wrap break-words text-sm text-ink">
            {noteToShareText(open)}
          </p>
          <p className="text-xs text-ink-muted">{labels.hint}</p>
        </div>
      ) : versions?.length === 0 ? (
        <p className="text-sm text-ink-muted">{labels.none}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {versions?.map((version) => (
            <li key={version.id}>
              <button
                type="button"
                onClick={() => setOpen(version)}
                className="flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-2 text-start hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="text-sm font-medium text-ink">{date(version)}</span>
                <span dir="auto" className="w-full truncate text-xs text-ink-muted">
                  {noteToShareText(version).replace(/\n+/g, ' ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
