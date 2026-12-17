import { db } from '../notes/db'
import { createNote } from '../notes/note'
import { saveNote } from '../notes/storage'
import type { Note } from '../notes/types'
import { holdChange, recordChange } from './pending'
import type { RemoteFolder, RemoteNote } from './rows'
import type { ConflictKind, ConflictRecord } from './types'

// Keeps the version of the server next to the one of this device, and holds the change so it is
// not sent. If a record already exists it is replaced by the newer version of the server.
export async function recordNoteConflict(remote: RemoteNote, now: number = Date.now()) {
  // A server that does not know about tags says nothing of them: the version kept has the tags
  // this device has, so choosing it later does not take them away.
  const local = remote.hasTags ? undefined : await db.notes.get(remote.note.id)
  const note = remote.hasTags ? remote.note : { ...remote.note, tagIds: local?.tagIds ?? [] }
  await db.transaction('rw', db.conflicts, db.pending, async () => {
    await db.conflicts.put({
      kind: 'note',
      id: remote.note.id,
      remote: note,
      remoteRevision: remote.meta.revision,
      remoteDevice: remote.device,
      detectedAt: now,
    })
    await holdChange('note', remote.note.id)
  })
}

export async function recordFolderConflict(remote: RemoteFolder, now: number = Date.now()) {
  await db.transaction('rw', db.conflicts, db.pending, async () => {
    await db.conflicts.put({
      kind: 'folder',
      id: remote.folder.id,
      remote: remote.folder,
      remoteRevision: remote.meta.revision,
      remoteDevice: remote.device,
      detectedAt: now,
    })
    await holdChange('folder', remote.folder.id)
  })
}

export async function getConflict(
  kind: ConflictKind,
  id: string,
): Promise<ConflictRecord | undefined> {
  return db.conflicts.get([kind, id])
}

export async function listConflicts(): Promise<ConflictRecord[]> {
  return (await db.conflicts.toArray()).sort((a, b) => a.detectedAt - b.detectedAt)
}

// The version of this device is the one that stays. It goes to the server on top of the version
// the server has now, so the user's decision is what ends up there.
export async function keepMine(kind: ConflictKind, id: string): Promise<void> {
  await db.transaction('rw', [db.conflicts, db.pending, db.serverRevisions], async () => {
    const conflict = await db.conflicts.get([kind, id])
    if (!conflict) return
    await db.serverRevisions.put({ kind, id, revision: conflict.remoteRevision })
    const waiting = await db.pending.get([kind, id])
    // Without the mark that holds it, it is sent in the next round.
    if (waiting) {
      const { held: _held, ...sendable } = waiting
      void _held
      await db.pending.put(sendable)
    } else await recordChange(kind, id)
    await db.conflicts.delete([kind, id])
  })
}

// The version of the server replaces the one of this device. The user asked for it, so it is not
// sent back: the server already has it.
export async function keepTheirs(kind: ConflictKind, id: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.notes, db.folders, db.conflicts, db.pending, db.serverRevisions],
    async () => {
      const conflict = await db.conflicts.get([kind, id])
      if (!conflict) return
      if (conflict.kind === 'note') await db.notes.put(conflict.remote)
      else await db.folders.put(conflict.remote)
      await db.serverRevisions.put({ kind, id, revision: conflict.remoteRevision })
      await db.pending.delete([kind, id])
      await db.conflicts.delete([kind, id])
    },
  )
}

// Keeps both: the version of the server becomes a new note of its own, and the version of this
// device stays as it is. Only for notes.
export async function keepBoth(
  id: string,
  copyTitle: string,
  now: number = Date.now(),
): Promise<Note | undefined> {
  const conflict = await db.conflicts.get(['note', id])
  if (!conflict || conflict.kind !== 'note') return undefined
  return db.transaction(
    'rw',
    [db.notes, db.conflicts, db.pending, db.serverRevisions],
    async () => {
      const theirs = conflict.remote
      const copy: Note = {
        ...createNote(
          { title: copyTitle, content: theirs.content, folderId: theirs.folderId },
          now,
        ),
        tagIds: theirs.tagIds,
        createdAt: theirs.createdAt,
        updatedAt: now,
        deletedAt: theirs.deletedAt,
      }
      await saveNote(copy)
      await keepMine('note', id)
      return copy
    },
  )
}
