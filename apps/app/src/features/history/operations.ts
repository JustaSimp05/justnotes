import { contentToPlainText } from '../editor/content'
import { db } from '../notes/db'
import { updateNote } from '../notes/note'
import { saveNote } from '../notes/storage'
import type { Note } from '../notes/types'
import { recordChange } from '../sync/pending'
import type { NoteVersion } from './types'

// While a note is being written, a version is kept this often and not at every letter.
export const VERSION_INTERVAL_MS = 10 * 60 * 1000
// How many versions of a note are kept. The server keeps the same number.
export const VERSIONS_KEPT = 20

// The versions of a note, the newest first.
export async function listNoteVersions(noteId: string): Promise<NoteVersion[]> {
  const versions = await db.noteVersions.where('noteId').equals(noteId).toArray()
  return versions.sort((a, b) => b.createdAt - a.createdAt || b.savedAt - a.savedAt)
}

export async function trimNoteVersions(noteId: string): Promise<void> {
  for (const old of (await listNoteVersions(noteId)).slice(VERSIONS_KEPT)) {
    await db.noteVersions.delete(old.id)
    await db.pending.delete(['noteVersion', old.id])
  }
}

// An empty note has nothing worth going back to.
function hasSomething(note: Note): boolean {
  return (
    note.title.trim() !== '' ||
    contentToPlainText(note.content).trim() !== '' ||
    note.content.includes('"imageId"')
  )
}

// Keeps the note as it is now, before it is changed. Call it inside a transaction that has the
// notes, the versions and the pending changes. With `always`, it does not wait for the interval.
export async function keepVersion(
  note: Note,
  now: number,
  { always = false }: { always?: boolean } = {},
): Promise<void> {
  if (!hasSomething(note)) return
  const latest = (await listNoteVersions(note.id))[0]
  if (latest && latest.title === note.title && latest.content === note.content) return
  if (!always && latest && now - latest.createdAt < VERSION_INTERVAL_MS) return
  const version: NoteVersion = {
    id: crypto.randomUUID(),
    noteId: note.id,
    title: note.title,
    content: note.content,
    savedAt: note.updatedAt,
    createdAt: now,
  }
  await db.noteVersions.put(version)
  await recordChange('noteVersion', version.id, now)
  await trimNoteVersions(note.id)
}

// Forgets the history of a note that is deleted for good. Call it inside a transaction that has
// the versions and the pending changes.
export async function dropNoteVersions(noteId: string): Promise<void> {
  for (const id of await db.noteVersions.where('noteId').equals(noteId).primaryKeys()) {
    await db.noteVersions.delete(id)
    await db.pending.delete(['noteVersion', id])
  }
}

// Puts the title and the text of a version back in the note. What the note says now is kept as a
// version first, so going back can be undone.
export async function restoreVersion(
  versionId: string,
  now: number = Date.now(),
): Promise<Note | undefined> {
  return db.transaction('rw', db.notes, db.noteVersions, db.pending, async () => {
    const version = await db.noteVersions.get(versionId)
    if (!version) return undefined
    const note = await db.notes.get(version.noteId)
    if (!note || note.deletedAt !== null) return undefined
    const { title, content } = version
    await keepVersion(note, now, { always: true })
    const restored = updateNote(note, { title, content }, now)
    await saveNote(restored)
    return restored
  })
}
