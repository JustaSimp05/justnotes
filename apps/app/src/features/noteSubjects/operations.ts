import { db } from '../notes/db'
import { getNote } from '../notes/storage'
import { getNoteSubject, saveNoteSubject } from './storage'

// Puts a note in a subject, taking it out of the one it was in. A note or a subject that is
// deleted cannot be used. Gives false when nothing changed.
export async function setNoteSubject(
  noteId: string,
  subjectId: string,
  now: number = Date.now(),
): Promise<boolean> {
  return db.transaction('rw', db.notes, db.scheduleSubjects, db.noteSubjects, async () => {
    const note = await getNote(noteId)
    if (!note || note.deletedAt !== null) return false
    const subject = await db.scheduleSubjects.get(subjectId)
    if (!subject || subject.deletedAt !== null) return false
    const link = await getNoteSubject(noteId)
    if (link && link.deletedAt === null && link.subjectId === subjectId) return false
    await saveNoteSubject({ noteId, subjectId, updatedAt: now, deletedAt: null })
    return true
  })
}

// Takes a note out of its subject. The note itself stays as it is.
export async function removeNoteSubject(
  noteId: string,
  now: number = Date.now(),
): Promise<boolean> {
  return db.transaction('rw', db.noteSubjects, async () => {
    const link = await getNoteSubject(noteId)
    if (!link || link.deletedAt !== null) return false
    await saveNoteSubject({ ...link, updatedAt: now, deletedAt: now })
    return true
  })
}
