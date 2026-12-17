import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addFolder,
  addSubfolder,
  deleteFolder,
  moveFolderToParent,
  updateFolderName,
} from '../folders/operations'
import { changeFolderColor } from '../folders/folderColorActions'
import { groupNotesIntoFolder } from '../folders/groupNotes'
import { createFolder } from '../folders/folder'
import { saveFolder } from '../folders/storage'
import { db } from '../notes/db'
import { addNote, deleteNote, editNote, moveNoteToFolder } from '../notes/operations'
import { createNote } from '../notes/note'
import { saveNote } from '../notes/storage'
import { clearSent, listPending } from './pending'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
})

async function pendingIds() {
  return (await listPending()).map((change) => `${change.kind}:${change.id}`).sort()
}

describe('what is written down when notes change', () => {
  it('a new note', async () => {
    const note = await addNote({ title: 'A' })
    expect(await pendingIds()).toEqual([`note:${note.id}`])
  })

  it('an edit, a move and a delete of the same note stay as one entry', async () => {
    const folder = await addFolder({ name: 'F' })
    const note = await addNote()
    await clearSent(await listPending())
    await editNote(note.id, { title: 'New' })
    await moveNoteToFolder(note.id, folder.id)
    await deleteNote(note.id)
    expect(await pendingIds()).toEqual([`note:${note.id}`])
  })

  it('nothing when the operation did nothing', async () => {
    const note = await addNote()
    await deleteNote(note.id)
    await clearSent(await listPending())
    await editNote(note.id, { title: 'on a deleted note' })
    await deleteNote(note.id)
    await moveNoteToFolder('missing', null)
    expect(await pendingIds()).toEqual([])
  })

  it('a note saved directly', async () => {
    await saveNote(createNote({ title: 'Direct' }))
    expect(await listPending()).toHaveLength(1)
  })
})

describe('what is written down when folders change', () => {
  it('a new folder, a rename, a color and a subfolder', async () => {
    const folder = await addFolder({ name: 'F' })
    await clearSent(await listPending())
    await updateFolderName(folder.id, 'Renamed')
    await changeFolderColor(folder.id, 'blue')
    const child = await addSubfolder(folder.id, { name: 'Child' })
    expect(await pendingIds()).toEqual([`folder:${folder.id}`, `folder:${child?.id}`].sort())
  })

  it('moving a folder', async () => {
    const a = await addFolder({ name: 'A' })
    const b = await addFolder({ name: 'B' })
    await clearSent(await listPending())
    await moveFolderToParent(a.id, b.id)
    expect(await pendingIds()).toEqual([`folder:${a.id}`])
  })

  it('deleting a folder writes down it and every note and subfolder that moved up', async () => {
    const folder = await addFolder({ name: 'F' })
    const child = await addSubfolder(folder.id, { name: 'Child' })
    const note = await addNote({ folderId: folder.id })
    const outside = await addNote()
    await clearSent(await listPending())
    await deleteFolder(folder.id)
    expect(await pendingIds()).toEqual(
      [`folder:${folder.id}`, `folder:${child?.id}`, `note:${note.id}`].sort(),
    )
    expect(await pendingIds()).not.toContain(`note:${outside.id}`)
  })

  it('grouping two notes writes down the new folder and both notes', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await clearSent(await listPending())
    const result = await groupNotesIntoFolder(a.id, b.id, 'Group')
    expect(await pendingIds()).toEqual(
      [`folder:${result?.folder.id}`, `note:${a.id}`, `note:${b.id}`].sort(),
    )
  })

  it('a folder saved directly', async () => {
    await saveFolder(createFolder({ name: 'Direct' }))
    expect(await listPending()).toHaveLength(1)
  })
})

describe('the change and its entry go together', () => {
  it('does not keep the entry of a change that failed', async () => {
    // A function cannot be stored by IndexedDB, so the write fails.
    const broken = { ...createNote({ title: 'Broken' }), content: (() => {}) as unknown as string }
    await expect(saveNote(broken)).rejects.toThrow()
    expect(await db.pending.count()).toBe(0)
    expect(await db.notes.count()).toBe(0)
  })
})
