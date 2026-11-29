import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addFolder, addSubfolder, deleteFolder, updateFolderName } from './operations'
import { useFolderTree, useFolders } from './useFolders'

beforeEach(async () => {
  await db.folders.clear()
})

describe('useFolders', () => {
  it('returns undefined while loading and then the folders', async () => {
    await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolders())
    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current?.map((folder) => folder.name)).toEqual(['Work']))
  })

  it('returns an empty list when there are no folders', async () => {
    const { result } = renderHook(() => useFolders())
    await waitFor(() => expect(result.current).toEqual([]))
  })

  it('updates when a folder is added', async () => {
    const { result } = renderHook(() => useFolders())
    await waitFor(() => expect(result.current).toEqual([]))
    await act(async () => {
      await addFolder({ name: 'Work' })
    })
    await waitFor(() => expect(result.current?.map((folder) => folder.name)).toEqual(['Work']))
  })

  it('updates when a folder is renamed', async () => {
    const folder = await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolders())
    await waitFor(() => expect(result.current?.length).toBe(1))
    await act(async () => {
      await updateFolderName(folder.id, 'Home')
    })
    await waitFor(() => expect(result.current?.[0]?.name).toBe('Home'))
  })

  it('removes a folder from the list when it is deleted', async () => {
    const folder = await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolders())
    await waitFor(() => expect(result.current?.length).toBe(1))
    await act(async () => {
      await deleteFolder(folder.id)
    })
    await waitFor(() => expect(result.current).toEqual([]))
  })
})

describe('useFolderTree', () => {
  it('returns an empty tree while loading', () => {
    const { result } = renderHook(() => useFolderTree())
    expect(result.current).toEqual([])
  })

  it('returns the folders as a tree', async () => {
    const work = await addFolder({ name: 'Work' })
    await addSubfolder(work.id, { name: 'Projects' })
    const { result } = renderHook(() => useFolderTree())
    await waitFor(() => expect(result.current).toHaveLength(1))
    expect(result.current[0]?.folder.name).toBe('Work')
    expect(result.current[0]?.children.map((node) => node.folder.name)).toEqual(['Projects'])
  })

  it('updates when a subfolder is added', async () => {
    const work = await addFolder({ name: 'Work' })
    const { result } = renderHook(() => useFolderTree())
    await waitFor(() => expect(result.current).toHaveLength(1))
    await act(async () => {
      await addSubfolder(work.id, { name: 'Projects' })
    })
    await waitFor(() => expect(result.current[0]?.children).toHaveLength(1))
  })
})
