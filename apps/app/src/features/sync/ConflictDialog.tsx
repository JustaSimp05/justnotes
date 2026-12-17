import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { LanguageCode } from '../../i18n/languages'
import { contentToPlainText } from '../editor/content'
import { getFolderColor } from '../folders/folderStyle'
import { getFolder } from '../folders/storage'
import type { Folder } from '../folders/types'
import { getNote } from '../notes/storage'
import type { Note } from '../notes/types'
import { getConflict, keepBoth, keepMine, keepTheirs } from './conflicts'
import type { ConflictKind, ConflictRecord } from './types'

export type ConflictDialogLabels = {
  noteTitle: string
  folderTitle: string
  noteIntro: string
  folderIntro: string
  // The version that is on this device.
  mine: string
  // The version that came from the account, from the device that wrote it.
  theirs: (device: string) => string
  unknownDevice: string
  edited: (when: string) => string
  untitled: string
  noText: string
  unnamedFolder: string
  deleted: string
  keepMine: string
  keepMineHint: string
  keepTheirs: string
  keepTheirsHint: string
  keepBoth: string
  keepBothHint: string
  // The title of the new note made from the other version.
  copyTitle: (title: string) => string
  editHint: string
  close: string
}

export type ConflictTarget = { kind: ConflictKind; id: string }

type View = {
  conflict: ConflictRecord
  local: Note | Folder | undefined
}

// null: there is no conflict (any more) for it.
async function loadView(target: ConflictTarget): Promise<View | null> {
  const conflict = await getConflict(target.kind, target.id)
  if (!conflict) return null
  const local = target.kind === 'note' ? await getNote(target.id) : await getFolder(target.id)
  return { conflict, local }
}

function Version({
  heading,
  when,
  children,
}: {
  heading: string
  when: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={heading}
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-surface p-4"
    >
      <h3 className="text-sm font-semibold">{heading}</h3>
      <p className="text-xs text-ink-muted">{when}</p>
      {children}
    </section>
  )
}

function NoteVersion({ note, labels }: { note: Note; labels: ConflictDialogLabels }) {
  const text = contentToPlainText(note.content).trim()
  return (
    <>
      {note.deletedAt !== null ? (
        <p className="text-xs font-medium text-accent">{labels.deleted}</p>
      ) : null}
      <p dir="auto" className="font-medium break-words">
        {note.title.trim() === '' ? labels.untitled : note.title}
      </p>
      <div
        dir="auto"
        tabIndex={0}
        className="max-h-64 overflow-y-auto text-sm break-words whitespace-pre-wrap outline-none focus-visible:outline-2 focus-visible:outline-accent"
      >
        {text === '' ? <span className="text-ink-muted">{labels.noText}</span> : text}
      </div>
    </>
  )
}

function FolderVersion({ folder, labels }: { folder: Folder; labels: ConflictDialogLabels }) {
  return (
    <>
      {folder.deletedAt !== null ? (
        <p className="text-xs font-medium text-accent">{labels.deleted}</p>
      ) : null}
      <p dir="auto" className="flex items-center gap-2 font-medium break-words">
        <span
          aria-hidden="true"
          className="size-4 shrink-0 rounded"
          style={{ backgroundColor: getFolderColor(folder).hex }}
        />
        {folder.name.trim() === '' ? labels.unnamedFolder : folder.name}
      </p>
    </>
  )
}

function Choice({
  label,
  hint,
  variant,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  variant?: 'primary' | 'secondary'
  disabled: boolean
  onClick: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant={variant} disabled={disabled} onClick={onClick}>
        {label}
      </Button>
      <p className="text-xs text-ink-muted">{hint}</p>
    </div>
  )
}

export type ConflictDialogProps = {
  // What is being resolved. null keeps the window closed.
  target: ConflictTarget | null
  onClose: () => void
  labels: ConflictDialogLabels
  language: LanguageCode
}

// Both versions side by side, and one button for each thing the user can decide. Each button is
// an action of the user: nothing here is overwritten or deleted on its own.
export function ConflictDialog({ target, onClose, labels, language }: ConflictDialogProps) {
  const view = useLiveQuery(
    () => (target ? loadView(target) : undefined),
    [target?.kind, target?.id],
  )
  const [busy, setBusy] = useState(false)

  // Someone else closed it (for example both sides became the same while it was open).
  useEffect(() => {
    if (target && view === null) onClose()
  }, [target, view, onClose])

  const open = target !== null && view !== undefined && view !== null
  const when = (timestamp: number) =>
    labels.edited(
      new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(timestamp),
      ),
    )

  async function decide(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  let body: ReactNode = null
  if (open && target && view) {
    const { conflict, local } = view
    const device = conflict.remoteDevice.name ?? labels.unknownDevice
    const isNote = conflict.kind === 'note'
    const theirTitle = isNote ? conflict.remote.title.trim() : ''
    body = (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-muted">{isNote ? labels.noteIntro : labels.folderIntro}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Version heading={labels.mine} when={local ? when(local.updatedAt) : ''}>
            {local && 'content' in local ? <NoteVersion note={local} labels={labels} /> : null}
            {local && !('content' in local) ? (
              <FolderVersion folder={local} labels={labels} />
            ) : null}
          </Version>
          <Version heading={labels.theirs(device)} when={when(conflict.remote.updatedAt)}>
            {conflict.kind === 'note' ? (
              <NoteVersion note={conflict.remote} labels={labels} />
            ) : (
              <FolderVersion folder={conflict.remote} labels={labels} />
            )}
          </Version>
        </div>
        <p className="text-xs text-ink-muted">{labels.editHint}</p>
        <div className="flex flex-col gap-4">
          <Choice
            label={labels.keepMine}
            hint={labels.keepMineHint}
            disabled={busy}
            onClick={() => void decide(() => keepMine(target.kind, target.id))}
          />
          <Choice
            variant="secondary"
            label={labels.keepTheirs}
            hint={labels.keepTheirsHint}
            disabled={busy}
            onClick={() => void decide(() => keepTheirs(target.kind, target.id))}
          />
          {isNote ? (
            <Choice
              variant="secondary"
              label={labels.keepBoth}
              hint={labels.keepBothHint}
              disabled={busy}
              onClick={() =>
                void decide(() =>
                  keepBoth(
                    target.id,
                    labels.copyTitle(theirTitle === '' ? labels.untitled : theirTitle),
                  ),
                )
              }
            />
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <Modal
      wide
      open={open}
      onClose={onClose}
      title={target?.kind === 'folder' ? labels.folderTitle : labels.noteTitle}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {labels.close}
        </Button>
      }
    >
      {body}
    </Modal>
  )
}
