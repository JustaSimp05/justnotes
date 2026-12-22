import type { AvatarApi, AvatarResult, AvatarUser } from './avatarApi'
import { versionFromMetadata } from './avatarApi'
import { prepareAvatar } from './avatarImage'
import type { PrepareAvatar } from './avatarImage'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'

// A copy of the picture is kept on the device, so it shows without internet.
export const AVATAR_CACHE_KEY = 'justnotes.avatar'

export type AvatarStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

type Cached = { userId: string; version: number; picture: string }

export type AvatarChange = AvatarResult | { ok: false; reason: 'unreadable' }

export type AvatarStore = {
  // The picture as an address an <img> can show, or null when there is none.
  getSnapshot: () => string | null
  subscribe: (listener: () => void) => () => void
  change: (file: Blob) => Promise<AvatarChange>
  remove: () => Promise<AvatarChange>
}

function readJson(storage: AvatarStorage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function readCache(storage: AvatarStorage): Cached | null {
  const value = readJson(storage, AVATAR_CACHE_KEY) as Partial<Cached> | null
  return value?.userId && typeof value.version === 'number' && value.picture
    ? (value as Cached)
    : null
}

function readSessionUser(storage: AvatarStorage): AvatarUser | null {
  const session = readJson(storage, ACCOUNT_STORAGE_KEY) as {
    user?: { id?: unknown; user_metadata?: unknown }
  } | null
  const id = session?.user?.id
  return typeof id === 'string'
    ? { id, version: versionFromMetadata(session?.user?.user_metadata) }
    : null
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function createAvatarStore(
  api: AvatarApi | null,
  storage: AvatarStorage,
  prepare: PrepareAvatar = prepareAvatar,
  now: () => number = Date.now,
): AvatarStore {
  let user = api ? readSessionUser(storage) : null
  const cached = readCache(storage)
  let picture = user && cached?.userId === user.id ? cached.picture : null
  const listeners = new Set<() => void>()

  function show(next: string | null) {
    if (next === picture) return
    picture = next
    listeners.forEach((listener) => listener())
  }

  function keep(value: Cached) {
    try {
      storage.setItem(AVATAR_CACHE_KEY, JSON.stringify(value))
    } catch {
      // No room on the device: it is read again next time.
    }
    show(value.picture)
  }

  function forget() {
    storage.removeItem(AVATAR_CACHE_KEY)
    show(null)
  }

  // Reads the picture of the user when the copy of this device is missing or old.
  async function refresh(next: AvatarUser | null) {
    user = next
    if (!api || !next || next.version === null) return forget()
    const copy = readCache(storage)
    if (copy?.userId === next.id) {
      show(copy.picture)
      if (copy.version === next.version) return
    } else {
      show(null)
    }
    try {
      const blob = await api.download(next.id)
      if (!blob || user?.id !== next.id || user.version !== next.version) return
      keep({ userId: next.id, version: next.version, picture: await toDataUrl(blob) })
    } catch {
      // Without internet the copy stays. It is tried again with the next change of the session.
    }
  }

  if (api) {
    api.onUser((next) => void refresh(next))
    if (user) void refresh(user)
  }

  return {
    getSnapshot: () => picture,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    async change(file) {
      if (!api || !user) return { ok: false, reason: 'unknown' }
      let small: Blob
      try {
        small = await prepare(file)
      } catch {
        return { ok: false, reason: 'unreadable' }
      }
      const { id } = user
      try {
        const sent = await api.upload(id, small)
        if (!sent.ok) return sent
        const version = now()
        const saved = await api.setVersion(version)
        if (!saved.ok) return saved
        user = { id, version }
        keep({ userId: id, version, picture: await toDataUrl(small) })
        return { ok: true }
      } catch {
        return { ok: false, reason: 'offline' }
      }
    },

    async remove() {
      if (!api || !user) return { ok: false, reason: 'unknown' }
      const { id } = user
      try {
        const removed = await api.remove(id)
        if (!removed.ok) return removed
        const saved = await api.setVersion(null)
        if (!saved.ok) return saved
        user = { id, version: null }
        forget()
        return { ok: true }
      } catch {
        return { ok: false, reason: 'offline' }
      }
    },
  }
}
