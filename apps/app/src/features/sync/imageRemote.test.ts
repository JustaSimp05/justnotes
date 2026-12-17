import { describe, expect, it, vi } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { createNoteImage } from '../images/image'
import { RemoteError } from './remote'
import { parseImageRow, toImageRow } from './rows'
import { createSupabaseRemote } from './supabaseRemote'
import type { RpcClient } from './supabaseRemote'

const device = { id: 'd1', name: 'Windows' }
const file = new Blob(['12345'], { type: 'image/png' })
const image = createNoteImage({ noteId: 'n1', blob: file, width: 4, height: 3 }, 1000, 'i1')
const server = { user_id: 'u', revision: 2, change_seq: 7 }

describe('toImageRow and parseImageRow', () => {
  it('uses the names of the table, with the size of the file and the device', () => {
    expect(toImageRow(image, device)).toEqual({
      id: 'i1',
      note_id: 'n1',
      mime_type: 'image/png',
      width: 4,
      height: 3,
      size: 5,
      created_at: 1000,
      updated_at: 1000,
      deleted_at: null,
      device_id: 'd1',
      device_name: 'Windows',
    })
  })

  it('reads back what the server sends, without the file', () => {
    const remote = parseImageRow({ ...toImageRow(image, device), ...server })
    expect(remote).toEqual({
      image: {
        id: 'i1',
        noteId: 'n1',
        mimeType: 'image/png',
        width: 4,
        height: 3,
        createdAt: 1000,
        updatedAt: 1000,
        deletedAt: null,
      },
      size: 5,
      meta: { revision: 2, changeSeq: 7 },
      device: { id: 'd1', name: 'Windows' },
    })
  })

  it.each([
    ['not an object', 'x'],
    ['without revision', { ...toImageRow(image, device), change_seq: 1 }],
    ['with a text as width', { ...toImageRow(image, device), ...server, width: '4' }],
    ['without the note', { ...toImageRow(image, device), ...server, note_id: undefined }],
  ])('leaves out a row that is %s', (_name, row) => {
    expect(parseImageRow(row)).toBeNull()
  })
})

function client(overrides: Partial<RpcClient>) {
  return {
    rpc: vi.fn(),
    rows: vi.fn(),
    userId: vi.fn(async () => 'user-9'),
    upload: vi.fn(async () => ({ data: null, error: null, status: 200 })),
    download: vi.fn(),
    ...overrides,
  } as unknown as RpcClient &
    Record<'upload' | 'download' | 'rpc' | 'rows' | 'userId', ReturnType<typeof vi.fn>>
}

async function failureOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof RemoteError ? error.kind : 'other'
  }
  return 'none'
}

describe('the files of the pictures in Supabase', () => {
  it('uploads to the folder of the user', async () => {
    const rpc = client({})
    await createSupabaseRemote(rpc).uploadImage('i1', file)
    expect(rpc.upload).toHaveBeenCalledWith('user-9/i1', file)
  })

  it('counts a file that was already there as done', async () => {
    const rpc = client({
      upload: vi.fn(async () => ({
        data: null,
        error: { message: 'The resource already exists' },
        status: 409,
      })),
    })
    await expect(createSupabaseRemote(rpc).uploadImage('i1', file)).resolves.toBeUndefined()
  })

  it('does not hide other refusals', async () => {
    const rpc = client({
      upload: vi.fn(async () => ({ data: null, error: { message: 'too big' }, status: 413 })),
    })
    expect(await failureOf(createSupabaseRemote(rpc).uploadImage('i1', file))).toBe('server')
  })

  it('says offline without an answer and auth without a session', async () => {
    const offline = client({
      upload: vi.fn(async () => ({ data: null, error: { message: 'fetch failed' }, status: 0 })),
    })
    expect(await failureOf(createSupabaseRemote(offline).uploadImage('i1', file))).toBe('offline')
    const signedOut = client({ userId: vi.fn(async () => null) })
    expect(await failureOf(createSupabaseRemote(signedOut).uploadImage('i1', file))).toBe('auth')
    expect(signedOut.upload).not.toHaveBeenCalled()
  })

  it('downloads from the folder of the user', async () => {
    const rpc = client({
      download: vi.fn(async () => ({ data: file, error: null, status: 200 })),
    })
    expect(await createSupabaseRemote(rpc).downloadImage('i1')).toBe(file)
    expect(rpc.download).toHaveBeenCalledWith('user-9/i1')
  })

  it('fails when what comes is not a file', async () => {
    const rpc = client({ download: vi.fn(async () => ({ data: 'x', error: null, status: 200 })) })
    expect(await failureOf(createSupabaseRemote(rpc).downloadImage('i1'))).toBe('server')
  })
})

describe('the data of the pictures in Supabase', () => {
  it('calls the function with the row and reads the answer', async () => {
    const row = { ...toImageRow(image, device), ...server }
    const rpc = client({ rpc: vi.fn(async () => ({ data: { row }, error: null, status: 200 })) })
    const remote = await createSupabaseRemote(rpc).pushImage(toImageRow(image, device))
    expect(rpc.rpc).toHaveBeenCalledWith('sync_push_image', { p_row: toImageRow(image, device) })
    if ('status' in remote) throw new Error('purged')
    expect(remote.image.id).toBe('i1')
    expect(remote.meta.revision).toBe(2)
  })

  it('refuses an answer that is not a picture', async () => {
    const rpc = client({
      rpc: vi.fn(async () => ({ data: { row: { id: 1 } }, error: null, status: 200 })),
    })
    expect(await failureOf(createSupabaseRemote(rpc).pushImage(toImageRow(image, device)))).toBe(
      'server',
    )
  })

  it('brings the pictures after a place, leaving out the invalid ones', async () => {
    const good = { ...toImageRow(image, device), ...server }
    const rpc = client({
      rows: vi.fn(async () => ({ data: [good, { id: 'bad' }], error: null, status: 200 })),
    })
    const pulled = await createSupabaseRemote(rpc).pullImages(5, 10)
    expect(rpc.rows).toHaveBeenCalledWith('images', 5, 10)
    expect(pulled.map((item) => item.image.id)).toEqual(['i1'])
  })
})

describe('the fake server for pictures', () => {
  it('keeps the file of a picture and its data apart', async () => {
    const fake = createFakeRemote()
    await fake.remote.uploadImage('i1', file)
    const saved = await fake.remote.pushImage(toImageRow(image, device))
    if ('status' in saved) throw new Error('purged')
    expect(saved.meta.revision).toBe(1)
    expect(await fake.remote.downloadImage('i1')).toBe(file)
    await expect(fake.remote.downloadImage('other')).rejects.toBeInstanceOf(RemoteError)
  })

  it('lets the most recent change of "deleted or not" win, and ignores an older one', async () => {
    const fake = createFakeRemote()
    await fake.remote.pushImage(toImageRow(image, device))
    const deleted = { ...toImageRow(image, device), updated_at: 3000, deleted_at: 3000 }
    const first = await fake.remote.pushImage(deleted)
    if ('status' in first) throw new Error('purged')
    expect(first.image.deletedAt).toBe(3000)
    const older = { ...toImageRow(image, device), updated_at: 2000, deleted_at: null }
    const result = await fake.remote.pushImage(older)
    if ('status' in result) throw new Error('purged')
    expect(result.image.deletedAt).toBe(3000)
    expect(result.meta.revision).toBe(2)
  })

  it('pulls pictures in order of change', async () => {
    const fake = createFakeRemote()
    fake.writeImage(toImageRow(image, device), file)
    expect((await fake.remote.pullImages(0, 10)).map((item) => item.image.id)).toEqual(['i1'])
    expect(await fake.remote.pullImages(1, 10)).toEqual([])
  })
})
