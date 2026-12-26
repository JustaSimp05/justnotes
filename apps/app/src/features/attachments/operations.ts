import { db } from '../notes/db'
import { recordChange } from '../sync/pending'
import type { Attachment } from './types'

// The same limit as the bucket of the server.
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const MAX_NAME_LENGTH = 200

export type AddResult = { ok: true; attachment: Attachment } | { ok: false; reason: 'too-big' }

// The files of a note that were not removed, the oldest first.
export async function listNoteAttachments(noteId: string): Promise<Attachment[]> {
  const all = await db.attachments.where('noteId').equals(noteId).toArray()
  return all.filter((item) => item.deletedAt === null).sort((a, b) => a.createdAt - b.createdAt)
}

// Read straight from the table, with its content whole: what a live list holds may be a copy.
export async function getAttachment(id: string): Promise<Attachment | undefined> {
  return db.attachments.get(id)
}

export async function addAttachment(
  noteId: string,
  file: File,
  now: number = Date.now(),
): Promise<AddResult> {
  if (file.size > MAX_ATTACHMENT_BYTES) return { ok: false, reason: 'too-big' }
  const mimeType = file.type || 'application/octet-stream'
  const attachment: Attachment = {
    id: crypto.randomUUID(),
    noteId,
    name: file.name.slice(-MAX_NAME_LENGTH),
    mimeType,
    size: file.size,
    blob: file.slice(0, file.size, mimeType),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  await db.transaction('rw', db.attachments, db.pending, async () => {
    await db.attachments.put(attachment)
    await recordChange('attachment', attachment.id, now)
  })
  return { ok: true, attachment }
}

// Takes a file off its note. It is only marked, so the other devices learn about it.
export async function removeAttachment(id: string, now: number = Date.now()): Promise<void> {
  await db.transaction('rw', db.attachments, db.pending, async () => {
    const found = await db.attachments.get(id)
    if (!found || found.deletedAt !== null) return
    await db.attachments.put({ ...found, deletedAt: now, updatedAt: now })
    await recordChange('attachment', id, now)
  })
}

// Forgets the files of a note that is deleted for good. Call it inside a transaction that has the
// attachments and the pending changes.
export async function dropNoteAttachments(noteId: string): Promise<void> {
  for (const id of await db.attachments.where('noteId').equals(noteId).primaryKeys()) {
    await db.attachments.delete(id)
    await db.pending.delete(['attachment', id])
  }
}
