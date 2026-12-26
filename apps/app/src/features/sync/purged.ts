import { dropNoteAttachments } from '../attachments/operations'
import { dropNoteVersions } from '../history/operations'
import { listAllNoteImages } from '../images/storage'
import { db } from '../notes/db'
import { recordChange } from './pending'

// What this device does when the server says a note was deleted for good, so it cannot be sent.
// The work of the user is never thrown away: a note in the trash is dropped (the user had already
// thrown it away), and any other note is kept as a new note with everything it had.

// Drops a note and its pictures from this device, with what was waiting to be sent about them.
export async function dropPurgedNote(id: string): Promise<void> {
  const tables = [
    db.notes,
    db.images,
    db.pins,
    db.noteSubjects,
    db.noteVersions,
    db.attachments,
    db.pending,
    db.conflicts,
  ]
  await db.transaction('rw', tables, async () => {
    for (const image of await listAllNoteImages(id)) {
      await db.images.delete(image.id)
      await db.pending.delete(['image', image.id])
    }
    await db.pins.delete(id)
    await db.pending.delete(['pin', id])
    await db.noteSubjects.delete(id)
    await db.pending.delete(['noteSubject', id])
    await dropNoteVersions(id)
    await dropNoteAttachments(id)
    await db.notes.delete(id)
    await db.pending.delete(['note', id])
    await db.conflicts.delete(['note', id])
  })
}

// Keeps a note that cannot be sent under its own id as a new note, with a copy of its pictures.
// The new pictures have new ids too, so nothing collides with what the server has already removed,
// and the text of the note is changed to point at them. The old note and its pictures go away.
// The new note is sent on the next round. Returns the id of the new note.
export async function keepAsNewNote(id: string, now: number = Date.now()): Promise<string | null> {
  return db.transaction(
    'rw',
    [
      db.notes,
      db.images,
      db.pins,
      db.noteSubjects,
      db.noteVersions,
      db.attachments,
      db.pending,
      db.conflicts,
    ],
    async () => {
      const note = await db.notes.get(id)
      if (!note) return null
      const newId = crypto.randomUUID()
      let content = note.content
      const images = await listAllNoteImages(id)
      for (const image of images) {
        await db.images.delete(image.id)
        await db.pending.delete(['image', image.id])
        // A picture that was already removed has nothing to bring along.
        if (image.deletedAt !== null) continue
        const newImageId = crypto.randomUUID()
        content = content.split(image.id).join(newImageId)
        await db.images.put({ ...image, id: newImageId, noteId: newId, updatedAt: now })
        await recordChange('image', newImageId, now)
      }
      await db.notes.delete(id)
      await db.pending.delete(['note', id])
      await db.conflicts.delete(['note', id])
      await db.notes.put({ ...note, id: newId, content, updatedAt: now })
      await recordChange('note', newId, now)
      // The pin goes with the note, under its new id.
      const pin = await db.pins.get(id)
      if (pin) {
        await db.pins.delete(id)
        await db.pending.delete(['pin', id])
        await db.pins.put({ ...pin, noteId: newId, updatedAt: now })
        await recordChange('pin', newId, now)
      }
      const link = await db.noteSubjects.get(id)
      if (link) {
        await db.noteSubjects.delete(id)
        await db.pending.delete(['noteSubject', id])
        await db.noteSubjects.put({ ...link, noteId: newId, updatedAt: now })
        await recordChange('noteSubject', newId, now)
      }
      // The history goes along too, as new versions: the server dropped the ones of the old id.
      for (const version of await db.noteVersions.where('noteId').equals(id).toArray()) {
        const versionId = crypto.randomUUID()
        await db.noteVersions.put({ ...version, id: versionId, noteId: newId })
        await recordChange('noteVersion', versionId, now)
      }
      await dropNoteVersions(id)
      // The files too, with new ids, so they are sent again under the new note.
      for (const file of await db.attachments.where('noteId').equals(id).toArray()) {
        const fileId = crypto.randomUUID()
        await db.attachments.put({ ...file, id: fileId, noteId: newId, updatedAt: now })
        await recordChange('attachment', fileId, now)
      }
      await dropNoteAttachments(id)
      return newId
    },
  )
}
