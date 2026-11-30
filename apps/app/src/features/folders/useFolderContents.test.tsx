import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { addFolder, addSubfolder } from './operations'
import { useFolderContents } from './useFolderContents'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('useFolderContents', () => {
  it('returns undefined when no folder is given', () => {
    const { result } = renderHook(() => useFolderContents(null))
    expect(result.current).toBeUndefined()
  })

  it('returns undefined while loading and then the counts', async () => {
    const folder = await addFolder({ name: 'Work' })
    await addNote({ title: 'A', folderId: folder.id })
    const { result } = renderHook(() => useFolderContents(folder.id))
    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toEqual({ notes: 1, subfolders: 0 }))
  })

  it('updates when a note is added to the folder', async () => {
    const folder = await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolderContents(folder.id))
    await waitFor(() => expect(result.current).toEqual({ notes: 0, subfolders: 0 }))
    await act(async () => {
      await addNote({ title: 'A', folderId: folder.id })
    })
    await waitFor(() => expect(result.current).toEqual({ notes: 1, subfolders: 0 }))
  })

  it('updates when a subfolder is added', async () => {
    const folder = await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolderContents(folder.id))
    await waitFor(() => expect(result.current).toEqual({ notes: 0, subfolders: 0 }))
    await act(async () => {
      await addSubfolder(folder.id, { name: 'Projects' })
    })
    await waitFor(() => expect(result.current).toEqual({ notes: 0, subfolders: 1 }))
  })
})
