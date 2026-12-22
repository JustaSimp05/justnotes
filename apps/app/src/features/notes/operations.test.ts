import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFolder, markFolderDeleted } from '../folders/folder'
import { saveFolder } from '../folders/storage'
import { addImage } from '../images/operations'
import { getImage } from '../images/storage'
import { db } from './db'
import { createNote, markNoteDeleted } from './note'
import {
  addNote,
  deleteNote,
  editNote,
  emptyTrash,
  purgeExpiredNotes,
  purgeNote,
  restoreNote,
} from './operations'
import { getNote, listNotes, saveNote } from './storage'

beforeEach(async () => {
  await db.notes.clear()
  await db.images.clear()
  await db.folders.clear()
  await db.pending.clear()
  await db.conflicts.clear()
  await db.serverRevisions.clear()
  await db.purges.clear()
})

describe('addNote', () => {
  it('saves a new empty note by default', async () => {
    const note = await addNote()
    expect(note.title).toBe('')
    expect(await getNote(note.id)).toEqual(note)
  })

  it('saves the given title and content', async () => {
    const note = await addNote({ title: 'Ideas', content: 'Buy milk' })
    expect(await getNote(note.id)).toMatchObject({
      title: 'Ideas',
      content: 'Buy milk',
    })
  })
})

describe('editNote', () => {
  it('saves the changes and refreshes updatedAt', async () => {
    await saveNote(createNote({ title: 'Old', content: 'Text' }, 1000, 'a'))
    const updated = await editNote('a', { title: 'New' }, 2000)
    expect(updated).toMatchObject({
      title: 'New',
      content: 'Text',
      updatedAt: 2000,
    })
    expect(await getNote('a')).toEqual(updated)
  })

  it('returns undefined for a note that does not exist', async () => {
    expect(await editNote('missing', { title: 'New' })).toBeUndefined()
  })

  it('does not undo a change that is written while the edit is being saved', async () => {
    await saveNote(createNote({ title: 'Old', content: 'Text' }, 1000, 'a'))

    // The other change (for example one that the sync brings) is asked for after the edit has
    // started and before it has finished.
    const edit = editNote('a', { title: 'New' }, 2000)
    const other = db.notes.update('a', { content: 'From another device' })
    await Promise.all([edit, other])

    expect(await getNote('a')).toMatchObject({ title: 'New', content: 'From another device' })
  })

  it('does not edit a deleted note', async () => {
    const note = createNote({ title: 'Old' }, 1000, 'a')
    await saveNote(markNoteDeleted(note, 2000))
    expect(await editNote('a', { title: 'New' }, 3000)).toBeUndefined()
    expect((await getNote('a'))?.title).toBe('Old')
  })
})

describe('deleteNote', () => {
  it('marks the note as deleted and keeps it stored', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const deleted = await deleteNote('a', 3000)
    expect(deleted?.deletedAt).toBe(3000)
    expect(await getNote('a')).toEqual(deleted)
  })

  it('removes the note from the list', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 2000, 'b'))
    await deleteNote('a', 3000)
    const notes = await listNotes()
    expect(notes.map((note) => note.id)).toEqual(['b'])
  })

  it('returns undefined for a note that does not exist', async () => {
    expect(await deleteNote('missing')).toBeUndefined()
  })

  it('sends the pictures of the note to the trash with it, and no other', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 1000, 'b'))
    const mine = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    const other = await addImage({ noteId: 'b', blob: new Blob(['y']), width: 1, height: 1 })
    await deleteNote('a', 3000)
    expect((await getImage(mine.id))?.deletedAt).toBe(3000)
    expect((await getImage(other.id))?.deletedAt).toBeNull()
  })

  it('leaves the pictures alone for a note that does not exist', async () => {
    const image = await addImage({ noteId: 'ghost', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('ghost')
    expect((await getImage(image.id))?.deletedAt).toBeNull()
  })
})

describe('restoreNote', () => {
  it('takes the note out of the trash and puts it in the list again', async () => {
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await deleteNote('a', 3000)
    const restored = await restoreNote('a', 5000)
    expect(restored).toMatchObject({ id: 'a', title: 'Ideas', deletedAt: null, updatedAt: 5000 })
    expect((await listNotes()).map((note) => note.id)).toEqual(['a'])
  })

  it('brings back the pictures that went with it, and only those', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const early = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    const alive = await addImage({ noteId: 'a', blob: new Blob(['y']), width: 1, height: 1 })
    await db.images.update(early.id, { deletedAt: 1500 })
    await deleteNote('a', 3000)
    await restoreNote('a', 5000)
    expect((await getImage(alive.id))?.deletedAt).toBeNull()
    expect((await getImage(early.id))?.deletedAt).toBe(1500)
  })

  it('puts the note back in its folder', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'f'))
    await saveNote(createNote({ folderId: 'f' }, 1000, 'a'))
    await deleteNote('a', 3000)
    expect((await restoreNote('a', 5000))?.folderId).toBe('f')
  })

  it('puts the note at the top level when its folder was deleted meanwhile', async () => {
    await saveFolder(markFolderDeleted(createFolder({ name: 'Work' }, 1000, 'f'), 4000))
    await saveNote(markNoteDeleted(createNote({ folderId: 'f' }, 1000, 'a'), 3000))
    expect((await restoreNote('a', 5000))?.folderId).toBeNull()
  })

  it('puts the note at the top level when its folder does not exist any more', async () => {
    await saveNote(markNoteDeleted(createNote({ folderId: 'gone' }, 1000, 'a'), 3000))
    expect((await restoreNote('a', 5000))?.folderId).toBeNull()
  })

  it('records the change so it is sent to the other devices', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await deleteNote('a', 3000)
    await db.pending.clear()
    await restoreNote('a', 5000)
    expect(await db.pending.count()).toBeGreaterThan(0)
  })

  it('does nothing for a note that is not in the trash or does not exist', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    expect(await restoreNote('a', 5000)).toBeUndefined()
    expect(await restoreNote('missing', 5000)).toBeUndefined()
    expect((await getNote('a'))?.updatedAt).toBe(1000)
  })
})

describe('purgeNote', () => {
  it('deletes a note of the trash for good, with all its pictures', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const kept = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    const removed = await addImage({ noteId: 'a', blob: new Blob(['y']), width: 1, height: 1 })
    await db.images.update(removed.id, { deletedAt: 1500 })
    await deleteNote('a', 3000)
    expect(await purgeNote('a')).toBe(true)
    expect(await getNote('a')).toBeUndefined()
    expect(await getImage(kept.id)).toBeUndefined()
    expect(await getImage(removed.id)).toBeUndefined()
  })

  it('never touches a note that is not in the trash', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const image = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    expect(await purgeNote('a')).toBe(false)
    expect(await getNote('a')).toBeDefined()
    expect(await getImage(image.id)).toBeDefined()
  })

  it('does nothing for a note that does not exist', async () => {
    expect(await purgeNote('missing')).toBe(false)
  })

  it('leaves the other notes and their pictures alone', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 1000, 'b'))
    const other = await addImage({ noteId: 'b', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('a', 3000)
    await purgeNote('a')
    expect(await getNote('b')).toBeDefined()
    expect(await getImage(other.id)).toBeDefined()
  })

  it('forgets what was waiting to be sent, and the conflict, of the note and its pictures', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const image = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('a', 3000)
    await db.conflicts.put({ kind: 'note', id: 'a' } as never)
    await saveNote(createNote({}, 1000, 'other'))
    await purgeNote('a')
    expect(await db.pending.get(['note', 'a'])).toBeUndefined()
    expect(await db.pending.get(['image', image.id])).toBeUndefined()
    expect(await db.conflicts.get(['note', 'a'])).toBeUndefined()
    expect(await db.pending.get(['note', 'other'])).toBeDefined()
  })

  it('keeps the revision of the server it knew, so the same version is not taken as new', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await db.serverRevisions.put({ kind: 'note', id: 'a', revision: 4 })
    await deleteNote('a', 3000)
    await purgeNote('a')
    expect(await db.serverRevisions.get(['note', 'a'])).toEqual({
      kind: 'note',
      id: 'a',
      revision: 4,
    })
  })
})

describe('emptyTrash', () => {
  it('deletes every note of the trash and nothing else', async () => {
    await saveNote(createNote({}, 1000, 'live'))
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 1000, 'b'))
    const image = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('a', 3000)
    await deleteNote('b', 4000)
    expect(await emptyTrash()).toBe(2)
    expect(await getNote('a')).toBeUndefined()
    expect(await getNote('b')).toBeUndefined()
    expect(await getImage(image.id)).toBeUndefined()
    expect((await listNotes()).map((note) => note.id)).toEqual(['live'])
  })

  it('returns 0 when the trash is empty', async () => {
    await saveNote(createNote({}, 1000, 'live'))
    expect(await emptyTrash()).toBe(0)
  })
})

describe('purgeNote and the server', () => {
  it('writes down what the server has to be told', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    const image = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('a', 3000)
    await purgeNote('a', 8000)
    expect(await db.purges.get('a')).toEqual({
      id: 'a',
      deletedAt: 3000,
      purgedAt: 8000,
      imageIds: [image.id],
    })
  })

  it('writes nothing down for a note that is not in the trash', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await purgeNote('a', 8000)
    expect(await db.purges.count()).toBe(0)
  })

  it('writes down every note when the trash is emptied', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 1000, 'b'))
    await deleteNote('a', 3000)
    await deleteNote('b', 4000)
    await emptyTrash(9000)
    expect((await db.purges.toArray()).map((entry) => entry.id).sort()).toEqual(['a', 'b'])
    expect((await db.purges.get('b'))?.purgedAt).toBe(9000)
  })
})

describe('purgeExpiredNotes', () => {
  const DAY = 24 * 60 * 60 * 1000

  it('deletes for good the notes that were in the trash for 30 days, and no other', async () => {
    const now = 100 * DAY
    await saveNote(createNote({}, 1000, 'live'))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'old'), now - 31 * DAY))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'edge'), now - 30 * DAY))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'recent'), now - 29 * DAY))
    expect(await purgeExpiredNotes(now)).toBe(2)
    expect(await getNote('old')).toBeUndefined()
    expect(await getNote('edge')).toBeUndefined()
    expect(await getNote('recent')).toBeDefined()
    expect(await getNote('live')).toBeDefined()
  })

  it('also deletes their pictures and tells the server on the next sync', async () => {
    const now = 100 * DAY
    await saveNote(createNote({}, 1000, 'a'))
    const image = await addImage({ noteId: 'a', blob: new Blob(['x']), width: 1, height: 1 })
    await deleteNote('a', now - 40 * DAY)
    await purgeExpiredNotes(now)
    expect(await getImage(image.id)).toBeUndefined()
    expect(await db.purges.get('a')).toMatchObject({ id: 'a', purgedAt: now })
  })

  it('does nothing when no note is old enough', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await deleteNote('a', 50 * DAY)
    expect(await purgeExpiredNotes(60 * DAY)).toBe(0)
    expect(await getNote('a')).toBeDefined()
    expect(await db.purges.count()).toBe(0)
  })
})
