import { describe, expect, it, vi } from 'vitest'
import { RemoteError } from './remote'
import { createSupabaseRemote } from './supabaseRemote'
import type { RpcClient } from './supabaseRemote'
import {
  toFolderRow,
  toImageRow,
  toNoteRow,
  toScheduleRow,
  toScheduleSubjectRow,
  toTagRow,
} from './rows'

const device = { id: 'd1', name: 'Windows' }
const note = {
  id: 'n1',
  title: 'T',
  content: 'C',
  folderId: null,
  tagIds: [],
  createdAt: 1,
  updatedAt: 2,
  deletedAt: null,
}
const folder = { id: 'f1', name: 'F', parentId: null, createdAt: 1, updatedAt: 2, deletedAt: null }
const server = { user_id: 'u', revision: 4, change_seq: 9 }
const imageInfo = {
  id: 'i1',
  noteId: 'n1',
  mimeType: 'image/png',
  width: 1,
  height: 1,
  createdAt: 1,
  updatedAt: 2,
  deletedAt: null,
  blob: new Blob(['x']),
}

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
    if (result.status !== 'saved') throw new Error('not saved')
    expect(result.remote.meta).toEqual({ revision: 4, changeSeq: 9 })
  })

  it('calls the function of the tag and reads the tag the server keeps', async () => {
    const tag = { id: 't1', name: 'Travel', createdAt: 1, updatedAt: 2, deletedAt: null }
    const rpc = client({
      data: { row: { ...toTagRow(tag, device), ...server } },
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(rpc).pushTag(toTagRow(tag, device))
    expect(rpc.rpc).toHaveBeenCalledWith('sync_push_tag', { p_row: toTagRow(tag, device) })
    expect(result.tag.name).toBe('Travel')
    expect(result.meta).toEqual({ revision: 4, changeSeq: 9 })
  })

  it('refuses a tag answer that is not valid, and says it is the server', async () => {
    const tag = { id: 't1', name: 'Travel', createdAt: 1, updatedAt: 2, deletedAt: null }
    const rpc = client({ data: { row: { id: 5 } }, error: null, status: 200 })
    expect(await kindOf(createSupabaseRemote(rpc).pushTag(toTagRow(tag, device)))).toBe('server')
  })

  it('says it is the server when the function of tags does not exist yet', async () => {
    const tag = { id: 't1', name: 'Travel', createdAt: 1, updatedAt: 2, deletedAt: null }
    const rpc = client({ data: null, error: { message: 'not found' }, status: 404 })
    expect(await kindOf(createSupabaseRemote(rpc).pushTag(toTagRow(tag, device)))).toBe('server')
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

describe('createSupabaseRemote pulling', () => {
  function rowsClient(answer: Awaited<ReturnType<RpcClient['rows']>> | Error) {
    const rows = vi.fn(async () => {
      if (answer instanceof Error) throw answer
      return answer
    })
    return { rows } as unknown as RpcClient & { rows: ReturnType<typeof vi.fn> }
  }

  it('asks for the notes after a place in the order and parses them', async () => {
    const client = rowsClient({
      data: [{ ...toNoteRow(note, device), ...server }],
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(client).pullNotes(7, 200)
    expect(client.rows).toHaveBeenCalledWith('notes', 7, 200)
    expect(result).toHaveLength(1)
    expect(result[0].note.id).toBe('n1')
    expect(result[0].meta).toEqual({ revision: 4, changeSeq: 9 })
  })

  it('asks for the marks of the notes deleted for good and leaves out the invalid ones', async () => {
    const client = rowsClient({
      data: [
        { id: 'n1', user_id: 'u', purged_at: 5, change_seq: 12 },
        { id: 'n2' },
        { change_seq: 3 },
      ],
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(client).pullPurges(4, 50)
    expect(client.rows).toHaveBeenCalledWith('purged_notes', 4, 50)
    expect(result).toEqual([{ id: 'n1', changeSeq: 12 }])
  })

  it('asks for some notes by their ids', async () => {
    const client = rowsClient({
      data: [{ ...toNoteRow(note, device), ...server }],
      error: null,
      status: 200,
    })
    await createSupabaseRemote(client).pullNotes(0, 2, ['n1', 'n2'])
    expect(client.rows).toHaveBeenCalledWith('notes', 0, 2, ['n1', 'n2'])
  })

  it('asks for the index of a stretch of a table and leaves out the rows that are not valid', async () => {
    const index = vi.fn(async () => ({
      data: [
        { id: 'n1', revision: 3, change_seq: 10 },
        { id: 'n2', revision: 'x', change_seq: 11 },
        { revision: 1, change_seq: 12 },
      ],
      error: null,
      status: 200,
    }))
    const client = { index } as unknown as RpcClient
    const result = await createSupabaseRemote(client).pullIndex('notes', 5, 40)
    expect(index).toHaveBeenCalledWith('notes', 5, 40, 1000)
    expect(result).toEqual([{ id: 'n1', revision: 3, changeSeq: 10 }])
  })

  it('asks for the folders', async () => {
    const client = rowsClient({
      data: [{ ...toFolderRow(folder, device), ...server }],
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(client).pullFolders(0, 10)
    expect(client.rows).toHaveBeenCalledWith('folders', 0, 10)
    expect(result[0].folder.id).toBe('f1')
  })

  it('asks for the changes of the tags table and reads them', async () => {
    const tag = { id: 't1', name: 'Travel', createdAt: 1, updatedAt: 2, deletedAt: null }
    const client = rowsClient({
      data: [{ ...toTagRow(tag, device), ...server }, { id: 5 }],
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(client).pullTags(7, 10)
    expect(client.rows).toHaveBeenCalledWith('tags', 7, 10)
    expect(result.map((row) => row.tag.id)).toEqual(['t1'])
  })

  it('leaves out the rows that are not valid instead of stopping', async () => {
    const client = rowsClient({
      data: [{ id: 5 }, { ...toNoteRow(note, device), ...server }, 'junk', null],
      error: null,
      status: 200,
    })
    expect(await createSupabaseRemote(client).pullNotes(0, 10)).toHaveLength(1)
  })

  it('gives an empty list when there is nothing new', async () => {
    const client = rowsClient({ data: [], error: null, status: 200 })
    expect(await createSupabaseRemote(client).pullNotes(0, 10)).toEqual([])
  })

  it('says offline, auth or server like the sending does', async () => {
    const pull = (answer: Parameters<typeof rowsClient>[0]) =>
      kindOf(createSupabaseRemote(rowsClient(answer)).pullNotes(0, 10))
    expect(await pull(new TypeError('Failed to fetch'))).toBe('offline')
    expect(await pull({ data: null, error: { message: 'x' }, status: 0 })).toBe('offline')
    expect(await pull({ data: null, error: { message: 'x' }, status: 401 })).toBe('auth')
    expect(await pull({ data: null, error: { message: 'x' }, status: 500 })).toBe('server')
    expect(await pull({ data: { not: 'a list' }, error: null, status: 200 })).toBe('server')
  })
})

describe('createSupabaseRemote deleting for good', () => {
  it('calls the function with the dates and the device and understands "purged"', async () => {
    const rpc = client({ data: { status: 'purged' }, error: null, status: 200 })
    const result = await createSupabaseRemote(rpc).purgeNote('n1', 100, 200, device)
    expect(rpc.rpc).toHaveBeenCalledWith('sync_purge_note', {
      p_id: 'n1',
      p_deleted_at: 100,
      p_purged_at: 200,
      p_device_id: 'd1',
      p_device_name: 'Windows',
    })
    expect(result).toEqual({ status: 'purged' })
  })

  it('returns the note when the server did not delete it', async () => {
    const rpc = client({
      data: { status: 'not-deleted', row: { ...toNoteRow(note, device), ...server } },
      error: null,
      status: 200,
    })
    const result = await createSupabaseRemote(rpc).purgeNote('n1', 100, 200, device)
    expect(result.status).toBe('not-deleted')
    if (result.status === 'not-deleted') expect(result.remote.note.id).toBe('n1')
  })

  it('fails with a server error when the answer is not understood', async () => {
    const rpc = client({ data: { status: 'maybe' }, error: null, status: 200 })
    expect(await kindOf(createSupabaseRemote(rpc).purgeNote('n1', 1, 2, device))).toBe('server')
    const noRow = client({ data: { status: 'not-deleted' }, error: null, status: 200 })
    expect(await kindOf(createSupabaseRemote(noRow).purgeNote('n1', 1, 2, device))).toBe('server')
  })

  it('says offline when there is no connection', async () => {
    const rpc = client(new Error('network'))
    expect(await kindOf(createSupabaseRemote(rpc).purgeNote('n1', 1, 2, device))).toBe('offline')
  })
})

describe('createSupabaseRemote removing the files of deleted pictures', () => {
  const ok = (data: unknown) => ({ data, error: null, status: 200 })

  function filesClient(lists: unknown[][]) {
    const purgedFiles = vi.fn(async () => {
      const next = lists.shift() ?? []
      return ok(next.map((id) => ({ image_id: id })))
    })
    const remove = vi.fn(async () => ok([]))
    const clearPurgedFiles = vi.fn(async () => ok(null))
    const userId = vi.fn(async () => 'u1')
    return { purgedFiles, remove, clearPurgedFiles, userId } as unknown as RpcClient & {
      purgedFiles: ReturnType<typeof vi.fn>
      remove: ReturnType<typeof vi.fn>
      clearPurgedFiles: ReturnType<typeof vi.fn>
      userId: ReturnType<typeof vi.fn>
    }
  }

  it('removes the files of the list with the path of the user, and then clears the list', async () => {
    const rpc = filesClient([['i1', 'i2'], []])
    const left = await createSupabaseRemote(rpc).removePurgedFiles()
    expect(left).toBe(0)
    expect(rpc.remove).toHaveBeenCalledWith(['u1/i1', 'u1/i2'])
    expect(rpc.clearPurgedFiles).toHaveBeenCalledWith(['i1', 'i2'])
  })

  it('does nothing when the list is empty', async () => {
    const rpc = filesClient([[]])
    expect(await createSupabaseRemote(rpc).removePurgedFiles()).toBe(0)
    expect(rpc.remove).not.toHaveBeenCalled()
    expect(rpc.clearPurgedFiles).not.toHaveBeenCalled()
  })

  it('goes through several groups of files', async () => {
    const rpc = filesClient([['i1'], ['i2'], []])
    await createSupabaseRemote(rpc).removePurgedFiles()
    expect(rpc.remove).toHaveBeenCalledTimes(2)
    expect(rpc.clearPurgedFiles).toHaveBeenCalledTimes(2)
  })

  it('says there is more to do when the list never ends', async () => {
    const lists = Array.from({ length: 50 }, (_, index) => [`i${index}`])
    const rpc = filesClient(lists)
    expect(await createSupabaseRemote(rpc).removePurgedFiles()).toBe(1)
    expect(rpc.remove.mock.calls.length).toBeLessThanOrEqual(20)
  })

  it('keeps the list when the files could not be removed', async () => {
    const rpc = filesClient([['i1']])
    rpc.remove.mockResolvedValue({ data: null, error: { message: 'down' }, status: 0 })
    expect(await kindOf(createSupabaseRemote(rpc).removePurgedFiles())).toBe('offline')
    expect(rpc.clearPurgedFiles).not.toHaveBeenCalled()
  })

  it('says the user must sign in when nobody is signed in', async () => {
    const rpc = filesClient([['i1']])
    rpc.userId.mockResolvedValue(null)
    expect(await kindOf(createSupabaseRemote(rpc).removePurgedFiles())).toBe('auth')
    expect(rpc.remove).not.toHaveBeenCalled()
  })
})

describe('createSupabaseRemote with notes deleted for good', () => {
  it('understands that a note was deleted for good', async () => {
    const rpc = client({ data: { status: 'purged' }, error: null, status: 200 })
    expect(await createSupabaseRemote(rpc).pushNote(toNoteRow(note, device), 1)).toEqual({
      status: 'purged',
    })
  })

  it('understands that the note of a picture was deleted for good', async () => {
    const rpc = client({ data: { purged: true }, error: null, status: 200 })
    const row = { ...toImageRow(imageInfo, device) }
    expect(await createSupabaseRemote(rpc).pushImage(row)).toEqual({ status: 'purged' })
  })

  it('never takes that answer for a folder', async () => {
    const rpc = client({ data: { status: 'purged' }, error: null, status: 200 })
    expect(await kindOf(createSupabaseRemote(rpc).pushFolder(toFolderRow(folder, device), 0))).toBe(
      'server',
    )
  })
})

describe('createSupabaseRemote: schedules', () => {
  const schedule = { id: 's1', name: 'Semester', createdAt: 1, updatedAt: 2, deletedAt: null }
  const subject = {
    id: 'u1',
    scheduleId: 's1',
    name: 'Math',
    days: [1, 3] as (1 | 3)[],
    kind: null,
    modality: null,
    startMinutes: 480,
    endMinutes: 600,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 1,
    updatedAt: 2,
    deletedAt: null,
  }

  it('calls the functions of the schedule and of the subject, and reads what the server keeps', async () => {
    const scheduleRpc = client({
      data: { row: { ...toScheduleRow(schedule, device), ...server } },
      error: null,
      status: 200,
    })
    const savedSchedule = await createSupabaseRemote(scheduleRpc).pushSchedule(
      toScheduleRow(schedule, device),
    )
    expect(scheduleRpc.rpc).toHaveBeenCalledWith('sync_push_schedule', {
      p_row: toScheduleRow(schedule, device),
    })
    expect(savedSchedule.schedule.name).toBe('Semester')
    expect(savedSchedule.meta).toEqual({ revision: 4, changeSeq: 9 })

    const subjectRpc = client({
      data: { row: { ...toScheduleSubjectRow(subject, device), ...server } },
      error: null,
      status: 200,
    })
    const savedSubject = await createSupabaseRemote(subjectRpc).pushScheduleSubject(
      toScheduleSubjectRow(subject, device),
    )
    expect(subjectRpc.rpc).toHaveBeenCalledWith('sync_push_schedule_subject', {
      p_row: toScheduleSubjectRow(subject, device),
    })
    expect(savedSubject.subject.days).toEqual([1, 3])
  })

  it('says the server answered wrongly when the row is not valid, or the call fails', async () => {
    const wrong = client({ data: { row: { id: 'x' } }, error: null, status: 200 })
    expect(
      await kindOf(createSupabaseRemote(wrong).pushSchedule(toScheduleRow(schedule, device))),
    ).toBe('server')
    const broken = client({
      data: null,
      error: { message: 'function not found', code: 'PGRST202' },
      status: 404,
    })
    expect(
      await kindOf(
        createSupabaseRemote(broken).pushScheduleSubject(toScheduleSubjectRow(subject, device)),
      ),
    ).toBe('server')
  })

  it('reads the rows of the two tables and leaves out the ones that are not valid', async () => {
    const rows = vi.fn(async (table: string) => ({
      data:
        table === 'schedules'
          ? [{ ...toScheduleRow(schedule, device), ...server }, { id: 'broken' }]
          : [{ ...toScheduleSubjectRow(subject, device), ...server }, { id: 'broken' }],
      error: null,
      status: 200,
    }))
    const remote = createSupabaseRemote({ rows } as unknown as RpcClient)
    expect((await remote.pullSchedules(5, 100)).map((row) => row.schedule.id)).toEqual(['s1'])
    expect((await remote.pullScheduleSubjects(7, 50)).map((row) => row.subject.id)).toEqual(['u1'])
    expect(rows).toHaveBeenCalledWith('schedules', 5, 100)
    expect(rows).toHaveBeenCalledWith('schedule_subjects', 7, 50)
  })
})
