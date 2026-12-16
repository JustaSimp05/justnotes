import { describe, expect, it, vi } from 'vitest'
import { RemoteError } from './remote'
import { createSupabaseRemote } from './supabaseRemote'
import type { RpcClient } from './supabaseRemote'
import { toFolderRow, toNoteRow } from './rows'

const device = { id: 'd1', name: 'Windows' }
const note = {
  id: 'n1',
  title: 'T',
  content: 'C',
  folderId: null,
  createdAt: 1,
  updatedAt: 2,
  deletedAt: null,
}
const folder = { id: 'f1', name: 'F', parentId: null, createdAt: 1, updatedAt: 2, deletedAt: null }
const server = { user_id: 'u', revision: 4, change_seq: 9 }

function client(answer: Awaited<ReturnType<RpcClient['rpc']>> | Error) {
  const rpc = vi.fn(async () => {
    if (answer instanceof Error) throw answer
    return answer
  })
  return { rpc } as unknown as RpcClient & { rpc: ReturnType<typeof vi.fn> }
}

async function kindOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof RemoteError ? error.kind : 'other'
  }
  return 'none'
}

describe('createSupabaseRemote', () => {
  it('calls the function of the note with the row and the revision it knew', async () => {
    const rpc = client({
      data: { status: 'saved', row: { ...toNoteRow(note, device), ...server } },
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(rpc).pushNote(toNoteRow(note, device), 3)
    expect(rpc.rpc).toHaveBeenCalledWith('sync_push_note', {
      p_row: toNoteRow(note, device),
      p_base_revision: 3,
    })
    expect(result.status).toBe('saved')
    expect(result.remote.meta).toEqual({ revision: 4, changeSeq: 9 })
  })

  it('calls the function of the folder', async () => {
    const rpc = client({
      data: { status: 'conflict', row: { ...toFolderRow(folder, device), ...server } },
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(rpc).pushFolder(toFolderRow(folder, device), 0)
    expect(rpc.rpc).toHaveBeenCalledWith('sync_push_folder', expect.any(Object))
    expect(result.status).toBe('conflict')
  })

  it('says offline when the request fails or does not reach the server', async () => {
    const remote = (answer: Parameters<typeof client>[0]) => createSupabaseRemote(client(answer))
    const row = toNoteRow(note, device)
    expect(await kindOf(remote(new TypeError('Failed to fetch')).pushNote(row, 0))).toBe('offline')
    expect(
      await kindOf(remote({ data: null, error: { message: 'x' }, status: 0 }).pushNote(row, 0)),
    ).toBe('offline')
  })

  it('says auth when the session is not valid', async () => {
    const row = toNoteRow(note, device)
    for (const status of [401, 403]) {
      const remote = createSupabaseRemote(client({ data: null, error: { message: 'x' }, status }))
      expect(await kindOf(remote.pushNote(row, 0))).toBe('auth')
    }
  })

  it('says server for any other refusal or an answer it does not understand', async () => {
    const row = toNoteRow(note, device)
    const cases = [
      { data: null, error: { message: 'boom' }, status: 500 },
      { data: null, error: null, status: 200 },
      { data: { status: 'maybe', row: {} }, error: null, status: 200 },
      { data: { status: 'saved', row: { id: 5 } }, error: null, status: 200 },
    ]
    for (const answer of cases) {
      expect(await kindOf(createSupabaseRemote(client(answer)).pushNote(row, 0))).toBe('server')
    }
  })
})
