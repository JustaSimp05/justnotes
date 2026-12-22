import { describe, expect, it, vi } from 'vitest'
import type { AvatarApi, AvatarUser } from './avatarApi'
import { middleSquare } from './avatarImage'
import { AVATAR_CACHE_KEY, createAvatarStore } from './avatarStore'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'

function setup(version: number | null = null, cache?: object) {
  const data = new Map<string, string>([
    [
      ACCOUNT_STORAGE_KEY,
      JSON.stringify({ user: { id: 'u1', user_metadata: { avatar_version: version } } }),
    ],
  ])
  if (cache) data.set(AVATAR_CACHE_KEY, JSON.stringify(cache))
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
  let emit: (user: AvatarUser | null) => void = () => {}
  const api = {
    onUser: vi.fn((listener: (user: AvatarUser | null) => void) => {
      emit = listener
      return () => {}
    }),
    upload: vi.fn<AvatarApi['upload']>().mockResolvedValue({ ok: true }),
    download: vi.fn<AvatarApi['download']>().mockResolvedValue(new Blob(['new'])),
    remove: vi.fn<AvatarApi['remove']>().mockResolvedValue({ ok: true }),
    setVersion: vi.fn<AvatarApi['setVersion']>().mockResolvedValue({ ok: true }),
  }
  const prepare = vi.fn(async () => new Blob(['small']))
  const store = createAvatarStore(api, storage, prepare, () => 500)
  return { store, api, data, prepare, emit: (user: AvatarUser | null) => emit(user) }
}

const cached = { userId: 'u1', version: 1, picture: 'data:old' }

describe('the profile picture', () => {
  it('shows the copy of the device without asking for it again', () => {
    const { store, api } = setup(1, cached)
    expect(store.getSnapshot()).toBe('data:old')
    expect(api.download).not.toHaveBeenCalled()
  })

  it('reads it again when another device changed it, and keeps the old one without internet', async () => {
    const fresh = setup(2, cached)
    await vi.waitFor(() => expect(fresh.store.getSnapshot()).not.toBe('data:old'))

    const offline = setup(1, cached)
    offline.api.download.mockRejectedValue(new Error('offline'))
    offline.emit({ id: 'u1', version: 2 })
    expect(offline.store.getSnapshot()).toBe('data:old')
  })

  it('goes away with the account and is never shown to another one', async () => {
    const { store, data, emit } = setup(1, cached)
    emit({ id: 'u2', version: null })
    expect(store.getSnapshot()).toBeNull()
    expect(data.has(AVATAR_CACHE_KEY)).toBe(false)
  })

  it('saves a new picture small and says which one is current', async () => {
    const { store, api } = setup()
    expect(await store.change(new Blob(['big']))).toEqual({ ok: true })
    expect(api.upload).toHaveBeenCalledWith('u1', expect.any(Blob))
    expect(api.setVersion).toHaveBeenCalledWith(500)
    expect(store.getSnapshot()).toMatch(/^data:/)
  })

  it('changes nothing when the picture cannot be read or sent', async () => {
    const { store, api, prepare } = setup(1, cached)
    api.upload.mockResolvedValue({ ok: false, reason: 'offline' })
    expect(await store.change(new Blob(['big']))).toEqual({ ok: false, reason: 'offline' })
    prepare.mockRejectedValueOnce(new Error('bad'))
    expect(await store.change(new Blob(['bad']))).toEqual({ ok: false, reason: 'unreadable' })
    expect(api.setVersion).not.toHaveBeenCalled()
    expect(store.getSnapshot()).toBe('data:old')
  })

  it('takes it away', async () => {
    const { store, api } = setup(1, cached)
    expect(await store.remove()).toEqual({ ok: true })
    expect(api.setVersion).toHaveBeenCalledWith(null)
    expect(store.getSnapshot()).toBeNull()
  })
})

describe('middleSquare', () => {
  it('takes the square of the middle', () => {
    expect(middleSquare(400, 200)).toEqual({ x: 100, y: 0, side: 200 })
    expect(middleSquare(200, 500)).toEqual({ x: 0, y: 150, side: 200 })
  })
})
