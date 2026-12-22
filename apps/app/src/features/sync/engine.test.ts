import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountStore } from '../account/accountStore'
import { ACCOUNT_STORAGE_KEY } from '../account/storedAccount'
import type { AccountApi } from '../account/types'
import { createFakeRemote } from '../../test/fakeRemote'
import { db } from '../notes/db'
import { addNote, editNote } from '../notes/operations'
import { addSchedule, addSubject } from '../schedules/operations'
import { createSyncEngine } from './engine'
import type { EngineOptions } from './engine'
import { listPending } from './pending'
import { RemoteError } from './remote'
import { toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }

function accountOf(email: string | null) {
  const api: AccountApi = {
    onChange: () => () => {},
    signUp: async () => ({ ok: true, needsCode: true }),
    confirmSignUp: async () => ({ ok: true }),
    resendCode: async () => ({ ok: true }),
    signIn: async () => ({ ok: true }),
    signOut: async () => ({ ok: true }),
    changePassword: vi.fn().mockResolvedValue({ ok: true }),
    updateName: async () => ({ ok: true }),
    requestEmailChange: async () => ({ ok: true }),
    confirmEmailChange: async () => ({ ok: true, done: true }),
    requestPasswordReset: async () => ({ ok: true }),
    resetPassword: async () => ({ ok: true }),
  }
  const saved = email === null ? null : JSON.stringify({ user: { email } })
  return createAccountStore(api, { getItem: (key) => (key === ACCOUNT_STORAGE_KEY ? saved : null) })
}

function setup(options: Partial<EngineOptions> & { email?: string | null } = {}) {
  const server = createFakeRemote()
  const { email = 'ana@example.com', ...rest } = options
  let time = 1000
  const engine = createSyncEngine({
    account: accountOf(email),
    getRemote: () => server.remote,
    getDevice: async () => device,
    isOnline: () => true,
    now: () => (time += 1),
    ...rest,
  })
  return { engine, server }
}

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
})

describe('when there is nothing to sync with', () => {
  it('is off when nobody is signed in', async () => {
    const { engine, server } = setup({ email: null })
    await addNote({ title: 'A' })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('off')
    expect(server.state.calls).toBe(0)
  })

  it('is off when the app has no server', async () => {
    const { engine } = setup({ getRemote: () => null })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('off')
  })
})

describe('a round', () => {
  it('links the device the first time and sends every note', async () => {
    const { engine, server } = setup()
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await db.pending.clear()

    await engine.syncNow()

    expect(engine.getSnapshot()).toMatchObject({ status: 'idle', held: 0 })
    expect(engine.getSnapshot().lastSyncAt).not.toBeNull()
    expect(server.notes.get(a.id)?.title).toBe('A')
    expect(server.notes.get(b.id)?.title).toBe('B')
    expect(await listPending()).toEqual([])
  })

  it('sends what changed here and brings what changed in the account', async () => {
    const { engine, server } = setup()
    const mine = await addNote({ title: 'Mine' })
    await engine.syncNow()
    server.writeNote({
      ...toNoteRow(mine, { id: 'd2', name: 'Android' }),
      title: 'Theirs',
      updated_at: 9000,
    })
    server.writeNote({
      ...toNoteRow({ ...mine, id: 'n2', title: 'New there' }, { id: 'd2', name: 'Android' }),
    })
    await addNote({ title: 'Another here' })

    await engine.syncNow()

    expect((await db.notes.get(mine.id))?.title).toBe('Theirs')
    expect((await db.notes.get('n2'))?.title).toBe('New there')
    expect([...server.notes.values()].some((row) => row.title === 'Another here')).toBe(true)
    expect(engine.getSnapshot().status).toBe('idle')
  })

  it('shows syncing while it runs', async () => {
    const { engine, server } = setup()
    await addNote({ title: 'A' })
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const original = server.remote.pushNote
    server.remote.pushNote = async (row, base) => {
      await gate
      return original(row, base)
    }
    const seen: string[] = []
    engine.subscribe(() => seen.push(engine.getSnapshot().status))

    const round = engine.syncNow()
    await vi.waitFor(() => expect(engine.getSnapshot().status).toBe('syncing'))
    release()
    await round

    expect(seen).toContain('syncing')
    expect(engine.getSnapshot().status).toBe('idle')
  })

  it('runs one round at a time and one more after it if asked meanwhile', async () => {
    const { engine, server } = setup()
    await addNote({ title: 'A' })
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const original = server.remote.pushNote
    let sends = 0
    server.remote.pushNote = async (row, base) => {
      sends += 1
      await gate
      return original(row, base)
    }

    const first = engine.syncNow()
    await vi.waitFor(() => expect(sends).toBe(1))
    const second = engine.syncNow()
    const third = engine.syncNow()
    await addNote({ title: 'Made while syncing' })
    release()
    await Promise.all([first, second, third])

    expect(server.notes.size).toBe(2)
    expect(await listPending()).toEqual([])
  })
})

describe('syncNow with only some parts', () => {
  it('pulls only those parts, and joins the ones asked for while a round runs', async () => {
    const { engine, server } = setup()
    server.writeNote(
      toNoteRow(
        {
          id: 'r1',
          title: 'Remote',
          content: 'x',
          folderId: null,
          tagIds: [],
          createdAt: 1,
          updatedAt: 2,
          deletedAt: null,
        },
        { id: 'other', name: 'Phone' },
      ),
    )
    await engine.syncNow(new Set(['pins']))
    expect(await db.notes.get('r1')).toBeUndefined()
    await engine.syncNow(new Set(['notes']))
    expect(await db.notes.get('r1')).toBeDefined()
  })

  it('does a full round when any of the calls that wait asked for everything', async () => {
    const { engine, server } = setup()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    await addNote({ title: 'Local' })
    const original = server.remote.pushNote
    server.remote.pushNote = async (row, base) => {
      await gate
      return original(row, base)
    }
    server.writeNote(
      toNoteRow(
        {
          id: 'r2',
          title: 'Remote',
          content: 'x',
          folderId: null,
          tagIds: [],
          createdAt: 1,
          updatedAt: 2,
          deletedAt: null,
        },
        { id: 'other', name: 'Phone' },
      ),
    )

    const first = engine.syncNow(new Set(['pins']))
    const second = engine.syncNow(new Set(['tags']))
    const third = engine.syncNow()
    release()
    await Promise.all([first, second, third])
    expect(await db.notes.get('r2')).toBeDefined()
  })
})

describe('when it cannot', () => {
  it('is offline when the device has no connection, and does not even try', async () => {
    const { engine, server } = setup({ isOnline: () => false })
    await addNote({ title: 'A' })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('offline')
    expect(server.state.calls).toBe(0)
    expect(await db.notes.count()).toBe(1)
  })

  it.each([
    ['offline', 'offline'],
    ['auth', 'auth'],
    ['server', 'error'],
  ] as const)('shows %s as %s and keeps everything for the next round', async (kind, status) => {
    const { engine, server } = setup()
    await addNote({ title: 'A' })
    server.state.failWith = new RemoteError(kind, 'x')
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe(status)
    expect(await listPending()).toHaveLength(1)

    server.state.failWith = null
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('idle')
    expect(await listPending()).toEqual([])
  })

  it('does not bring changes when sending already failed', async () => {
    const { engine, server } = setup()
    await addNote({ title: 'A' })
    server.state.failOnCall = 1
    await engine.syncNow()
    expect(server.state.calls).toBe(1)
  })

  it('shows an error, not a crash, when something unexpected breaks', async () => {
    let fail = true
    const { engine } = setup({
      getDevice: async () => {
        if (fail) throw new Error('boom')
        return device
      },
    })
    await addNote({ title: 'A' })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('error')
    fail = false
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('idle')
  })
})

describe('conflicts', () => {
  it('counts what is held back', async () => {
    const { engine, server } = setup()
    const note = await addNote({ title: 'Mine' })
    await engine.syncNow()
    server.writeNote({
      ...toNoteRow(note, { id: 'd2', name: 'Android' }),
      title: 'Theirs',
      updated_at: 9000,
    })
    await editNote(note.id, { title: 'Mine, edited' })

    await engine.syncNow()

    expect(engine.getSnapshot()).toMatchObject({ status: 'idle', held: 1 })
    expect((await db.notes.get(note.id))?.title).toBe('Mine, edited')
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
  })
})

describe('another account on the same device', () => {
  async function linkedToAna() {
    const first = setup({ email: 'ana@example.com' })
    await addNote({ title: 'Ana note' })
    await first.engine.syncNow()
  }

  it('asks before sending anything', async () => {
    await linkedToAna()
    const { engine, server } = setup({ email: 'luis@example.com' })
    await addNote({ title: 'Edited later' })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('needs-choice')
    expect(server.state.calls).toBe(0)
  })

  it('sends the notes when the user says yes', async () => {
    await linkedToAna()
    const { engine, server } = setup({ email: 'luis@example.com' })
    await engine.syncNow()
    await engine.acceptLink()
    expect(engine.getSnapshot().status).toBe('idle')
    expect([...server.notes.values()].map((row) => row.title)).toEqual(['Ana note'])
  })

  it('sends nothing and pauses when the user says no', async () => {
    await linkedToAna()
    const { engine, server } = setup({ email: 'luis@example.com' })
    await engine.syncNow()
    await engine.declineLink()
    expect(engine.getSnapshot().status).toBe('declined')
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('declined')
    expect(server.state.calls).toBe(0)
    expect(await db.notes.count()).toBe(1)
  })
})

describe('the snapshot', () => {
  it('tells the listeners only when something changed', async () => {
    const { engine } = setup()
    const listener = vi.fn()
    engine.subscribe(listener)
    await engine.syncNow()
    const calls = listener.mock.calls.length
    const before = engine.getSnapshot()
    expect(engine.getSnapshot()).toBe(before)
    expect(calls).toBeGreaterThan(0)
  })
})

describe('schedules in a round of sync', () => {
  it('sends the schedules made before they could sync, once the device is already linked', async () => {
    const { engine, server } = setup()
    // The device links to the account with one note, like any device that was already in use.
    await addNote({ title: 'A' })
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('idle')

    // The schedule was made before schedules could sync: nothing was written down for it.
    const created = await addSchedule('Semester 1')
    if (!created.ok) throw new Error('setup')
    await addSubject(created.schedule.id, { name: 'Math', days: [1] })
    await db.pending.clear()
    await db.syncState.delete('schedulesQueued')

    await engine.syncNow()
    expect(server.schedules.get(created.schedule.id)?.name).toBe('Semester 1')
    expect(server.scheduleSubjects.size).toBe(1)
    expect(await listPending()).toEqual([])
  })

  it('goes on with the rest of the round when the server has no schedules yet', async () => {
    const { engine, server } = setup()
    server.state.withoutSchedules = true
    const note = await addNote({ title: 'Note' })
    await addSchedule('Waiting')
    await engine.syncNow()
    expect(engine.getSnapshot().status).toBe('idle')
    expect(server.notes.has(note.id)).toBe(true)
    // The schedule waits on the list, safe on the device.
    expect(await db.schedules.count()).toBe(1)
    expect((await listPending()).map((change) => change.kind)).toEqual(['schedule'])
  })
})
