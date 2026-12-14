import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createFolderNamed, renameFolderNamed } from './folderActions'
import { useFolderOptions } from './useFolderOptions'

beforeEach(async () => {
  await db.folders.clear()
})

describe('useFolderOptions', () => {
  it('returns an empty list when there are no folders', () => {
    const { result } = renderHook(() => useFolderOptions())
    expect(result.current).toEqual([])
  })

  it('returns the folders as options with their paths', async () => {
    const work = await createFolderNamed('Work')
    if (!work.ok) throw new Error('Could not create Work')
    await createFolderNamed('Projects', work.folder.id)
    const { result } = renderHook(() => useFolderOptions())
    await waitFor(() =>
      expect(result.current.map((option) => option.path)).toEqual(['Work', 'Work / Projects']),
    )
  })

  it('updates when a folder is renamed', async () => {
    const work = await createFolderNamed('Work')
    if (!work.ok) throw new Error('Could not create Work')
    await createFolderNamed('Projects', work.folder.id)
    const { result } = renderHook(() => useFolderOptions())
    await waitFor(() => expect(result.current).toHaveLength(2))
    await act(async () => {
      await renameFolderNamed(work.folder.id, 'Home')
    })
    await waitFor(() =>
      expect(result.current.map((option) => option.path)).toEqual(['Home', 'Home / Projects']),
    )
  })
})
