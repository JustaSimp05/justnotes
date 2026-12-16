import 'fake-indexeddb/auto'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addImage, deleteImage } from './operations'
import { addressOf, useImageUrl } from './useImageUrl'

let counter = 0

beforeEach(async () => {
  await db.images.clear()
  // jsdom cannot make addresses for files.
  URL.createObjectURL = vi.fn(() => `blob:file-${counter++}`)
  URL.revokeObjectURL = vi.fn()
})

describe('addressOf', () => {
  it('gives the same address to the same file and another to a different one', () => {
    const file = new Blob(['a'])
    expect(addressOf(file)).toBe(addressOf(file))
    expect(addressOf(new Blob(['a']))).not.toBe(addressOf(file))
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2)
  })
})

describe('useImageUrl', () => {
  it('is loading first and then ready with the address and size', async () => {
    const image = await addImage({
      noteId: 'n',
      blob: new Blob(['a'], { type: 'image/png' }),
      width: 8,
      height: 6,
    })
    const { result } = renderHook(() => useImageUrl(image.id))
    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toMatchObject({ width: 8, height: 6 })
  })

  it('says missing for a picture that does not exist', async () => {
    const { result } = renderHook(() => useImageUrl('nope'))
    await waitFor(() => expect(result.current).toEqual({ status: 'missing' }))
  })

  it('still shows a picture that is in the trash', async () => {
    const image = await addImage({ noteId: 'n', blob: new Blob(['a']), width: 1, height: 1 })
    await deleteImage(image.id)
    const { result } = renderHook(() => useImageUrl(image.id))
    await waitFor(() => expect(result.current.status).toBe('ready'))
  })
})
