import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import {
  cleanFolderName,
  countFolderContents,
  createFolderNamed,
  renameFolderNamed,
} from './folderActions'
import { getFolder, listFolders } from './storage'
import type { Folder } from './types'

async function make(name: string, parentId: string | null = null): Promise<Folder> {
  const result = await createFolderNamed(name, parentId)
  if (!result.ok) throw new Error(`Could not create ${name}`)
  return result.folder
}

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('cleanFolderName', () => {
  it('trims the name and joins repeated spaces', () => {
    expect(cleanFolderName('  My   folder ')).toBe('My folder')
  })

  it('returns an empty string for a blank name', () => {
    expect(cleanFolderName('   ')).toBe('')
  })
})

describe('createFolderNamed', () => {
  it('creates a top-level folder with a clean name', async () => {
    const result = await createFolderNamed('  Work ')
    expect(result.ok).toBe(true)
    const folder = await make('Home')
    expect(folder).toMatchObject({ name: 'Home', parentId: null, deletedAt: null })
    expect((await listFolders()).map((item) => item.name)).toEqual(['Home', 'Work'])
  })

  it('creates a subfolder when it receives a parent', async () => {
    const work = await make('Work')
    const projects = await make('Projects', work.id)
    expect(projects.parentId).toBe(work.id)
    expect(await getFolder(projects.id)).toEqual(projects)
  })

  it('rejects a blank name without creating anything', async () => {
    expect(await createFolderNamed('   ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await listFolders()).toEqual([])
  })

  it('reports not-found when the parent does not exist', async () => {
    expect(await createFolderNamed('Projects', 'missing')).toEqual({
      ok: false,
      reason: 'not-found',
    })
    expect(await listFolders()).toEqual([])
  })
})

describe('renameFolderNamed', () => {
  it('renames the folder with a clean name', async () => {
    const work = await make('Work')
    const result = await renameFolderNamed(work.id, '  Home  office ')
    expect(result.ok).toBe(true)
    expect((await getFolder(work.id))?.name).toBe('Home office')
  })

  it('rejects a blank name and keeps the old one', async () => {
    const work = await make('Work')
    expect(await renameFolderNamed(work.id, '  ')).toEqual({ ok: false, reason: 'empty-name' })
    expect((await getFolder(work.id))?.name).toBe('Work')
  })

  it('reports not-found when the folder does not exist', async () => {
    expect(await renameFolderNamed('missing', 'Home')).toEqual({ ok: false, reason: 'not-found' })
  })
})

describe('countFolderContents', () => {
  it('returns zeros for an empty folder', async () => {
    const work = await make('Work')
    expect(await countFolderContents(work.id)).toEqual({ notes: 0, subfolders: 0 })
  })

  it('counts live notes and direct subfolders only', async () => {
    const work = await make('Work')
    const projects = await make('Projects', work.id)
    await make('Ideas', projects.id)
    const other = await make('Other')
    await addNote({ title: 'A', folderId: work.id })
    const trashed = await addNote({ title: 'B', folderId: work.id })
    await deleteNote(trashed.id)
    await addNote({ title: 'C', folderId: other.id })
    expect(await countFolderContents(work.id)).toEqual({ notes: 1, subfolders: 1 })
  })
})
