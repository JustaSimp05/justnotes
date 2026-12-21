import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { addFolder, addSubfolder, deleteFolderWithContents } from './operations'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
})

const none: ReadonlySet<string> = new Set()

async function tree() {
  const root = await addFolder({ name: 'Root' })
  const child = await addSubfolder(root.id, { name: 'Child' })
  const grandchild = await addSubfolder(child?.id ?? '', { name: 'Grandchild' })
  const other = await addFolder({ name: 'Other' })
  const inRoot = await addNote({ title: 'In root', folderId: root.id })
  const inChild = await addNote({ title: 'In child', folderId: child?.id ?? null })
  const inGrandchild = await addNote({ title: 'In grandchild', folderId: grandchild?.id ?? null })
  const inOther = await addNote({ title: 'In other', folderId: other.id })
  const loose = await addNote({ title: 'Loose' })
  return { root, child, grandchild, other, inRoot, inChild, inGrandchild, inOther, loose }
}

describe('deleteFolderWithContents', () => {
  it('sends every note inside to the trash and deletes the folders, at any depth', async () => {
    const t = await tree()
    const result = await deleteFolderWithContents(t.root.id, none, 5000)
    expect(result).toMatchObject({ ok: true, notes: 3, folders: 3 })
    for (const id of [t.root.id, t.child?.id, t.grandchild?.id]) {
      expect((await db.folders.get(id ?? ''))?.deletedAt).toBe(5000)
    }
    for (const note of [t.inRoot, t.inChild, t.inGrandchild]) {
      expect((await db.notes.get(note.id))?.deletedAt).toBe(5000)
    }
  })

  it('does not touch anything outside the folder', async () => {
    const t = await tree()
    await deleteFolderWithContents(t.root.id, none, 5000)
    expect((await db.folders.get(t.other.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.inOther.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.loose.id))?.deletedAt).toBeNull()
  })

  it('deletes only what is inside when it is a folder in the middle', async () => {
    const t = await tree()
    await deleteFolderWithContents(t.child?.id ?? '', none, 5000)
    expect((await db.folders.get(t.root.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.inRoot.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.inChild.id))?.deletedAt).toBe(5000)
    expect((await db.notes.get(t.inGrandchild.id))?.deletedAt).toBe(5000)
  })

  it('sends the pictures of the notes to the trash with them', async () => {
    const t = await tree()
    await db.images.put({
      id: 'img',
      noteId: t.inChild.id,
      mimeType: 'image/png',
      width: 1,
      height: 1,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
      blob: new Blob(['x']),
    })
    await deleteFolderWithContents(t.root.id, none, 5000)
    expect((await db.images.get('img'))?.deletedAt).toBe(5000)
  })

  it('writes down every change so it is sent to the account', async () => {
    const t = await tree()
    await db.pending.clear()
    await deleteFolderWithContents(t.root.id, none, 5000)
    const waiting = (await db.pending.toArray()).map((change) => `${change.kind}:${change.id}`)
    expect(waiting).toEqual(
      expect.arrayContaining([
        `folder:${t.root.id}`,
        `folder:${t.child?.id}`,
        `folder:${t.grandchild?.id}`,
        `note:${t.inRoot.id}`,
        `note:${t.inGrandchild.id}`,
      ]),
    )
    expect(waiting).not.toContain(`note:${t.loose.id}`)
  })

  it('refuses, and changes nothing, when a folder inside is locked', async () => {
    const t = await tree()
    const result = await deleteFolderWithContents(
      t.root.id,
      new Set([t.grandchild?.id ?? '']),
      5000,
    )
    expect(result).toEqual({ ok: false, reason: 'locked' })
    expect((await db.folders.get(t.root.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.inRoot.id))?.deletedAt).toBeNull()
    expect((await db.notes.get(t.inGrandchild.id))?.deletedAt).toBeNull()
  })

  it('says so when the folder does not exist or is already deleted', async () => {
    expect(await deleteFolderWithContents('nope', none)).toEqual({ ok: false, reason: 'not-found' })
    const t = await tree()
    await deleteFolderWithContents(t.root.id, none, 5000)
    expect(await deleteFolderWithContents(t.root.id, none, 6000)).toEqual({
      ok: false,
      reason: 'not-found',
    })
  })

  it('does not count notes that were already in the trash', async () => {
    const t = await tree()
    await db.notes.update(t.inRoot.id, { deletedAt: 1000 })
    const result = await deleteFolderWithContents(t.root.id, none, 5000)
    expect(result).toMatchObject({ ok: true, notes: 2 })
    expect((await db.notes.get(t.inRoot.id))?.deletedAt).toBe(1000)
  })
})
