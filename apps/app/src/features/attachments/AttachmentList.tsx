import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { defaultBackupFiles } from '../backup/files'
import type { SaveBackupFile } from '../backup/files'
import { blobBytes } from '../backup/storage'
import { addAttachment, getAttachment, listNoteAttachments, removeAttachment } from './operations'
import type { Attachment } from './types'

export type AttachmentLabels = {
  add: string
  save: string
  remove: string
  // Asks before taking a file off the note.
  confirmRemove: (name: string) => string
  cancel: string
  tooBig: string
  failed: string
}

function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Android only takes a type written like this one.
function safeType(mimeType: string): string {
  return /^[a-z]+\/[a-z0-9.+-]+$/.test(mimeType) ? mimeType : 'application/octet-stream'
}

// The files of a note, under its text.
export function AttachmentList({
  noteId,
  labels,
  save,
}: {
  noteId: string
  labels: AttachmentLabels
  save?: SaveBackupFile
}) {
  const attachments = useLiveQuery(() => listNoteAttachments(noteId), [noteId])
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Attachment | null>(null)

  async function add(files: File[]) {
    setError(null)
    try {
      for (const file of files) {
        const result = await addAttachment(noteId, file)
        if (!result.ok) setError(labels.tooBig)
      }
    } catch {
      setError(labels.failed)
    }
  }

  async function download(item: Attachment) {
    setError(null)
    try {
      const saveFile = save ?? defaultBackupFiles().save
      const stored = await getAttachment(item.id)
      if (!stored) return
      await saveFile(stored.name, await blobBytes(stored.blob), safeType(stored.mimeType))
    } catch {
      setError(labels.failed)
    }
  }

  return (
    <div className="flex shrink-0 flex-col gap-1">
      {attachments && attachments.length > 0 ? (
        <ul className="flex max-h-32 flex-col gap-1 overflow-y-auto">
          {attachments.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-line bg-surface-raised py-1 ps-3 pe-1"
            >
              <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-ink">
                {item.name}
              </span>
              <span className="text-xs whitespace-nowrap text-ink-muted">
                {readableSize(item.size)}
              </span>
              <Button variant="ghost" onClick={() => void download(item)}>
                {labels.save}
              </Button>
              <Button variant="ghost" onClick={() => setRemoving(item)}>
                {labels.remove}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-testid="attachment-input"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          void add(files)
        }}
      />
      <Button variant="ghost" className="self-start" onClick={() => input.current?.click()}>
        {labels.add}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      ) : null}
      {removing ? (
        <Modal
          open
          onClose={() => setRemoving(null)}
          title={labels.remove}
          footer={
            <>
              <Button variant="secondary" onClick={() => setRemoving(null)}>
                {labels.cancel}
              </Button>
              <Button
                onClick={() => {
                  void removeAttachment(removing.id)
                  setRemoving(null)
                }}
              >
                {labels.remove}
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink">{labels.confirmRemove(removing.name)}</p>
        </Modal>
      ) : null}
    </div>
  )
}
