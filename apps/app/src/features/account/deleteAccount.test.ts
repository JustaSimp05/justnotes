import { describe, expect, it, vi } from 'vitest'
import type { SyncStatus } from '../sync/engine'
import { deleteAccount } from './deleteAccount'
import type { DeletionApi } from './deletionApi'
import { createDeletionApi } from './deletionApi'

function setup(status: SyncStatus = 'idle', overrides: Partial<DeletionApi> = {}) {
  const steps: string[] = []
  const step = (name: string) => async () => {
    steps.push(name)
    return { ok: true } as const
  }
  const api: DeletionApi = {
    checkPassword: step('password'),
    checkReady: step('ready'),
    removeFiles: step('files'),
    deleteAccount: step('delete'),
    ...overrides,
  }
  const run = () =>
    deleteAccount({
      api,
      sync: {
        syncNow: async () => void steps.push('sync'),
        getSnapshot: () => ({ status }),
      },
      email: 'ana@example.com',
      userId: 'u1',
      password: 'secret',
      signOut: async () => void steps.push('signOut'),
    })
  return { run, steps }
}

describe('deleteAccount', () => {
  it('copies everything here before anything is deleted, then signs out', async () => {
    const { run, steps } = setup()
    expect(await run()).toEqual({ ok: true })
    expect(steps).toEqual(['password', 'ready', 'sync', 'files', 'delete', 'signOut'])
  })

  it.each(['offline', 'error', 'auth'] as const)('deletes nothing when sync ends %s', async (s) => {
    const { run, steps } = setup(s)
    expect(await run()).toEqual({ ok: false, reason: 'sync-failed' })
    expect(steps).toEqual(['password', 'ready', 'sync'])
  })

  it('removes no file when the password is wrong or the service is not ready', async () => {
    const wrong = setup('idle', {
      checkPassword: async () => ({ ok: false, reason: 'invalid-credentials' }),
    })
    expect(await wrong.run()).toEqual({ ok: false, reason: 'invalid-credentials' })
    expect(wrong.steps).toEqual([])

    const notReady = setup('idle', { checkReady: async () => ({ ok: false, reason: 'unknown' }) })
    expect(await notReady.run()).toEqual({ ok: false, reason: 'unknown' })
    expect(notReady.steps).toEqual(['password'])
  })

  it('stays signed in when the account could not be deleted', async () => {
    const { run, steps } = setup('idle', {
      deleteAccount: async () => ({ ok: false, reason: 'offline' }),
    })
    expect(await run()).toEqual({ ok: false, reason: 'offline' })
    expect(steps).not.toContain('signOut')
  })
})

describe('removing the files of the account', () => {
  it('removes page after page and then the profile picture', async () => {
    const pictures = {
      list: vi
        .fn()
        .mockResolvedValueOnce({ data: [{ name: 'a' }, { name: 'b' }], error: null })
        .mockResolvedValue({ data: [], error: null }),
      remove: vi.fn().mockResolvedValue({ data: [{}, {}], error: null }),
    }
    const avatars = { remove: vi.fn().mockResolvedValue({ data: [], error: null }) }
    const client = {
      storage: { from: (name: string) => (name === 'avatars' ? avatars : pictures) },
    } as unknown as Parameters<typeof createDeletionApi>[0]
    expect(await createDeletionApi(client).removeFiles('u1')).toEqual({ ok: true })
    expect(pictures.remove).toHaveBeenCalledWith(['u1/a', 'u1/b'])
    expect(avatars.remove).toHaveBeenCalledWith(['u1/avatar.jpg'])
  })
})
