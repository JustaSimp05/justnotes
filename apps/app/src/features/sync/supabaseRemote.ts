import { RemoteError } from './remote'
import type { PullTable, PurgedAnswer, PurgeResult, PushResult, RemoteStore } from './remote'
import {
  parseFolderRow,
  parseImageRow,
  parseIndexRow,
  parseNoteRow,
  parseNoteSubjectRow,
  parseNoteVersionRow,
  parseAttachmentRow,
  parsePinRow,
  parsePurgeRow,
  parseScheduleRow,
  parseScheduleSubjectRow,
  parseTagRow,
} from './rows'

type RpcAnswer = {
  data: unknown
  error: { message: string; code?: string } | null
  status: number
}

// The part of the client of Supabase that the sync uses.
// Where the attached files go.
const FILE_BUCKET = 'note-files'

// What a client that cannot list the files to remove answers: none.
const noFiles = async () => ({ data: [], error: null, status: 200 })

function readAttachmentIds(data: unknown): string[] {
  if (!Array.isArray(data)) return []
  return data
    .map((row) => (row as { attachment_id?: unknown }).attachment_id)
    .filter((id): id is string => typeof id === 'string')
}

export type RpcClient = {
  rpc: (name: string, args: Record<string, unknown>) => Promise<RpcAnswer>
  // The rows of a table whose place in the order of changes is after `afterSeq`, oldest first.
  rows: (
    table:
      | 'notes'
      | 'folders'
      | 'images'
      | 'purged_notes'
      | 'tags'
      | 'pins'
      | 'note_subjects'
      | 'note_versions'
      | 'attachments'
      | 'schedules'
      | 'schedule_subjects',
    afterSeq: number,
    limit: number,
    // Only the rows with these ids, wherever they are in the order of changes.
    ids?: readonly string[],
  ) => Promise<RpcAnswer>
  // Only the id, the version and the place in the order of changes of the rows of a table that
  // are after `afterSeq` and up to `upToSeq`.
  index: (table: PullTable, afterSeq: number, upToSeq: number, limit: number) => Promise<RpcAnswer>
  // The id of the signed-in user, which names the folder of their files. null: nobody is signed in.
  userId: () => Promise<string | null>
  // Files of pictures. The path is "<user id>/<picture id>".
  upload: (path: string, file: Blob, bucket?: string) => Promise<RpcAnswer>
  download: (path: string, bucket?: string) => Promise<RpcAnswer>
  // The ids of the pictures whose files are waiting to be removed (the server limits the list).
  purgedFiles: () => Promise<RpcAnswer>
  // Removes files from the storage. A file that is not there is not an error.
  remove: (paths: string[], bucket?: string) => Promise<RpcAnswer>
  // Takes pictures off the list of files to remove.
  clearPurgedFiles: (ids: string[]) => Promise<RpcAnswer>
  // The same for the attached files.
  purgedAttachments?: () => Promise<RpcAnswer>
  clearPurgedAttachments?: (ids: string[]) => Promise<RpcAnswer>
}

// What the storage says when the file was already there.
function alreadyThere(error: { message: string }, status: number): boolean {
  return status === 409 || /already exists|duplicate/i.test(error.message)
}

async function call(request: () => Promise<RpcAnswer>): Promise<unknown> {
  let answer: RpcAnswer
  try {
    answer = await request()
  } catch {
    // The request itself failed: there is no connection.
    throw new RemoteError('offline', 'Could not reach the server')
  }
  if (answer.error) {
    if (answer.status === 0) throw new RemoteError('offline', 'Could not reach the server')
    if (answer.status === 401 || answer.status === 403) {
      throw new RemoteError('auth', 'Not signed in')
    }
    throw new RemoteError(
      'server',
      `The server refused the request (${answer.status})`,
      alreadyThere(answer.error, answer.status),
    )
  }
  return answer.data
}

function readStatus(data: unknown): { status: 'saved' | 'conflict' | 'purged'; row: unknown } {
  if (typeof data === 'object' && data !== null) {
    const { status, row } = data as { status?: unknown; row?: unknown }
    if (status === 'saved' || status === 'conflict' || status === 'purged') return { status, row }
  }
  throw new RemoteError('server', 'The server answered something unexpected')
}

function withRemote<T>(status: 'saved' | 'conflict', remote: T | null): PushResult<T> {
  if (remote === null) throw new RemoteError('server', 'The server sent a row that is not valid')
  return { status, remote }
}

// The most rows of the index that one question brings: the stretch of the order of changes that is
// looked at again (see PULL_OVERLAP in pull.ts) never has more rows than this.
const INDEX_LIMIT = 1000

// The rows of a table. The ids are only passed on when there are some.
function rowsOf(
  client: RpcClient,
  table: Parameters<RpcClient['rows']>[0],
  afterSeq: number,
  limit: number,
  ids?: readonly string[],
) {
  return ids === undefined
    ? client.rows(table, afterSeq, limit)
    : client.rows(table, afterSeq, limit, ids)
}

function readRows(data: unknown): unknown[] {
  if (!Array.isArray(data))
    throw new RemoteError('server', 'The server answered something unexpected')
  return data
}

function present<T>(value: T | null): value is T {
  return value !== null
}

function readPurge(data: unknown): PurgeResult {
  if (typeof data === 'object' && data !== null) {
    const { status, row } = data as { status?: unknown; row?: unknown }
    if (status === 'purged') return { status }
    if (status === 'not-deleted') {
      const remote = parseNoteRow(row)
      if (remote !== null) return { status, remote }
    }
  }
  throw new RemoteError('server', 'The server answered something unexpected')
}

// Files are removed in groups; this many groups at most per call, so a round always ends.
const REMOVE_GROUPS = 20

const purgedAnswer: PurgedAnswer = { status: 'purged' }

function readIds(data: unknown): string[] {
  return readRows(data)
    .map((row) =>
      typeof row === 'object' && row !== null ? (row as { image_id?: unknown }).image_id : null,
    )
    .filter((id): id is string => typeof id === 'string')
}

export function createSupabaseRemote(client: RpcClient): RemoteStore {
  async function pathOf(id: string): Promise<string> {
    let user: string | null
    try {
      user = await client.userId()
    } catch {
      throw new RemoteError('offline', 'Could not reach the server')
    }
    if (user === null) throw new RemoteError('auth', 'Not signed in')
    return `${user}/${id}`
  }

  return {
    async uploadImage(id, file) {
      const path = await pathOf(id)
      try {
        await call(() => client.upload(path, file))
      } catch (error) {
        // The same file sent twice is fine: it is exactly what is wanted to be there.
        if (error instanceof RemoteError && error.kind === 'server' && error.duplicate) return
        throw error
      }
    },
    async downloadImage(id) {
      const path = await pathOf(id)
      const data = await call(() => client.download(path))
      if (!(data instanceof Blob)) {
        throw new RemoteError('server', 'The server answered something unexpected')
      }
      return data
    },
    async pushImage(row) {
      const data = await call(() => client.rpc('sync_push_image', { p_row: row }))
      if (
        typeof data === 'object' &&
        data !== null &&
        (data as { purged?: unknown }).purged === true
      ) {
        return purgedAnswer
      }
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parseImageRow(saved)
      if (remote === null)
        throw new RemoteError('server', 'The server sent a row that is not valid')
      return remote
    },
    async pullImages(afterSeq, limit) {
      const data = await call(() => client.rows('images', afterSeq, limit))
      return readRows(data).map(parseImageRow).filter(present)
    },
    async removePurgedFiles() {
      // The attached files first. A server without them yet does not stop the pictures.
      try {
        const ids = readAttachmentIds(await call(() => client.purgedAttachments?.() ?? noFiles()))
        if (ids.length > 0) {
          const paths = await Promise.all(ids.map(pathOf))
          await call(() => client.remove(paths, FILE_BUCKET))
          await call(() => client.clearPurgedAttachments?.(ids) ?? noFiles())
        }
      } catch (error) {
        if (!(error instanceof RemoteError && error.kind === 'server')) throw error
      }
      for (let group = 0; group < REMOVE_GROUPS; group += 1) {
        const ids = readIds(await call(() => client.purgedFiles()))
        if (ids.length === 0) return 0
        const paths = await Promise.all(ids.map(pathOf))
        await call(() => client.remove(paths))
        // The list is only cleared after the files are gone, so a failure tries again.
        await call(() => client.clearPurgedFiles(ids))
      }
      // There may be more: the next round goes on.
      return 1
    },
    async purgeNote(id, deletedAt, purgedAt, device) {
      const data = await call(() =>
        client.rpc('sync_purge_note', {
          p_id: id,
          p_deleted_at: deletedAt,
          p_purged_at: purgedAt,
          p_device_id: device.id,
          p_device_name: device.name,
        }),
      )
      return readPurge(data)
    },
    async pushNote(row, baseRevision) {
      const data = await call(() =>
        client.rpc('sync_push_note', { p_row: row, p_base_revision: baseRevision }),
      )
      const { status, row: saved } = readStatus(data)
      if (status === 'purged') return purgedAnswer
      return withRemote(status, parseNoteRow(saved))
    },
    async pushFolder(row, baseRevision) {
      const data = await call(() =>
        client.rpc('sync_push_folder', { p_row: row, p_base_revision: baseRevision }),
      )
      const { status, row: saved } = readStatus(data)
      // Only notes are deleted for good: a folder is never answered with that.
      if (status === 'purged')
        throw new RemoteError('server', 'The server answered something unexpected')
      return withRemote(status, parseFolderRow(saved))
    },
    async pullIndex(table, afterSeq, upToSeq) {
      const data = await call(() => client.index(table, afterSeq, upToSeq, INDEX_LIMIT))
      return readRows(data).map(parseIndexRow).filter(present)
    },
    async pullNotes(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'notes', afterSeq, limit, ids))
      // A row that is not valid is left out instead of stopping everything.
      return readRows(data).map(parseNoteRow).filter(present)
    },
    async pullPurges(afterSeq, limit) {
      const data = await call(() => client.rows('purged_notes', afterSeq, limit))
      return readRows(data).map(parsePurgeRow).filter(present)
    },
    async pushTag(row) {
      const data = await call(() => client.rpc('sync_push_tag', { p_row: row }))
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parseTagRow(saved)
      if (remote === null) {
        throw new RemoteError('server', 'The server sent a row that is not valid')
      }
      return remote
    },
    async pullTags(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'tags', afterSeq, limit, ids))
      return readRows(data).map(parseTagRow).filter(present)
    },
    async pushPin(row) {
      const data = await call(() => client.rpc('sync_push_pin', { p_row: row }))
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parsePinRow(saved)
      if (remote === null) {
        throw new RemoteError('server', 'The server sent a row that is not valid')
      }
      return remote
    },
    async pullPins(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'pins', afterSeq, limit, ids))
      return readRows(data).map(parsePinRow).filter(present)
    },
    async pushNoteSubject(row) {
      const data = await call(() => client.rpc('sync_push_note_subject', { p_row: row }))
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parseNoteSubjectRow(saved)
      if (remote === null) {
        throw new RemoteError('server', 'The server sent a row that is not valid')
      }
      return remote
    },
    async pullNoteSubjects(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'note_subjects', afterSeq, limit, ids))
      return readRows(data).map(parseNoteSubjectRow).filter(present)
    },
    async uploadAttachment(id, file) {
      const path = await pathOf(id)
      try {
        await call(() => client.upload(path, file, FILE_BUCKET))
      } catch (error) {
        if (error instanceof RemoteError && error.kind === 'server' && error.duplicate) return
        throw error
      }
    },
    async downloadAttachment(id) {
      const path = await pathOf(id)
      const data = await call(() => client.download(path, FILE_BUCKET))
      if (!(data instanceof Blob)) {
        throw new RemoteError('server', 'The server answered something unexpected')
      }
      return data
    },
    async pushAttachment(row) {
      const data = await call(() => client.rpc('sync_push_attachment', { p_row: row }))
      const answer = typeof data === 'object' && data !== null ? data : {}
      if ((answer as { purged?: unknown }).purged === true) return { status: 'purged' as const }
      const saved = parseAttachmentRow((answer as { row?: unknown }).row)
      if (saved === null) throw new RemoteError('server', 'The server sent a row that is not valid')
      return saved
    },
    async pullAttachments(afterSeq, limit) {
      const data = await call(() => client.rows('attachments', afterSeq, limit))
      return readRows(data).map(parseAttachmentRow).filter(present)
    },
    async pushNoteVersion(row) {
      await call(() => client.rpc('sync_push_note_version', { p_row: row }))
    },
    async pullNoteVersions(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'note_versions', afterSeq, limit, ids))
      return readRows(data).map(parseNoteVersionRow).filter(present)
    },
    async pushSchedule(row) {
      const data = await call(() => client.rpc('sync_push_schedule', { p_row: row }))
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parseScheduleRow(saved)
      if (remote === null) {
        throw new RemoteError('server', 'The server sent a row that is not valid')
      }
      return remote
    },
    async pullSchedules(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'schedules', afterSeq, limit, ids))
      return readRows(data).map(parseScheduleRow).filter(present)
    },
    async pushScheduleSubject(row) {
      const data = await call(() => client.rpc('sync_push_schedule_subject', { p_row: row }))
      const saved =
        typeof data === 'object' && data !== null ? (data as { row?: unknown }).row : undefined
      const remote = parseScheduleSubjectRow(saved)
      if (remote === null) {
        throw new RemoteError('server', 'The server sent a row that is not valid')
      }
      return remote
    },
    async pullScheduleSubjects(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'schedule_subjects', afterSeq, limit, ids))
      return readRows(data).map(parseScheduleSubjectRow).filter(present)
    },
    async pullFolders(afterSeq, limit, ids) {
      const data = await call(() => rowsOf(client, 'folders', afterSeq, limit, ids))
      return readRows(data).map(parseFolderRow).filter(present)
    },
  }
}
