import { RemoteError } from '../features/sync/remote'
import type { PurgedAnswer, PurgeResult, PushResult, RemoteStore } from '../features/sync/remote'
import { parseFolderRow, parseImageRow, parseNoteRow } from '../features/sync/rows'
import type { RemoteFolder, RemoteImage, RemoteNote, RemotePurge } from '../features/sync/rows'
import type { FolderUpload, ImageUpload, NoteUpload } from '../features/sync/rows'

type Stored<T> = T & { user_id: string; revision: number; change_seq: number }

// A server in memory that follows the same rules as the SQL functions of supabase/migrations: it
// writes only when the device knew the latest revision, it says "saved" again for the same
// content, and otherwise it says "conflict" and writes nothing.
export function createFakeRemote() {
  const notes = new Map<string, Stored<NoteUpload>>()
  const folders = new Map<string, Stored<FolderUpload>>()
  const images = new Map<string, Stored<ImageUpload>>()
  // The files of the pictures, by picture id.
  const files = new Map<string, Blob>()
  // The notes deleted for good, and the files of their pictures that are still to be removed.
  const purgedNotes = new Map<string, { change_seq: number }>()
  const purgedFiles = new Set<string>()
  let seq = 0
  const state = {
    // When set, every call fails with this error, as if the connection was lost.
    failWith: null as RemoteError | null,
    // Fails the call number n (counting from 1) only, to test a lost connection in the middle.
    failOnCall: null as number | null,
    // Throws away the answer of a call that did write, as if the connection dropped after.
    loseAnswerOnCall: null as number | null,
    calls: 0,
  }

  function check(): void {
    state.calls += 1
    if (state.failWith) throw state.failWith
    if (state.failOnCall === state.calls) throw new RemoteError('offline', 'lost')
  }

  function sameContent(a: object, b: object, keys: string[]): boolean {
    return keys.every(
      (key) => (a as Record<string, unknown>)[key] === (b as Record<string, unknown>)[key],
    )
  }

  function push<T extends NoteUpload | FolderUpload>(
    table: Map<string, Stored<T>>,
    row: T,
    base: number,
    keys: string[],
  ): { status: 'saved' | 'conflict'; row: Stored<T> } {
    const found = table.get(row.id)
    if (!found || (!sameContent(found, row, keys) && found.revision === base)) {
      const saved = {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      }
      table.set(row.id, saved)
      return { status: 'saved', row: saved }
    }
    if (sameContent(found, row, keys)) return { status: 'saved', row: found }
    return { status: 'conflict', row: found }
  }

  function changesAfter<T>(
    table: Map<string, { change_seq: number }>,
    afterSeq: number,
    limit: number,
    parse: (row: unknown) => T | null,
  ): T[] {
    check()
    return [...table.values()]
      .filter((row) => row.change_seq > afterSeq)
      .sort((a, b) => a.change_seq - b.change_seq)
      .slice(0, limit)
      .map(parse)
      .filter((row): row is T => row !== null)
  }

  const noteKeys = ['title', 'content', 'folder_id', 'created_at', 'updated_at', 'deleted_at']
  const folderKeys = ['name', 'parent_id', 'color', 'created_at', 'updated_at', 'deleted_at']

  function answer<T>(
    call: number,
    result: { status: 'saved' | 'conflict'; row: unknown },
    parse: (row: unknown) => T | null,
  ): PushResult<T> {
    if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
    const remote = parse(result.row)
    if (remote === null) throw new RemoteError('server', 'bad row')
    return { status: result.status, remote }
  }

  const remote: RemoteStore = {
    async pushNote(row, base) {
      check()
      const call = state.calls
      if (purgedNotes.has(row.id)) return { status: 'purged' }
      return answer(call, push(notes, row, base, noteKeys), parseNoteRow)
    },
    async pushFolder(row, base) {
      check()
      const call = state.calls
      return answer(call, push(folders, row, base, folderKeys), parseFolderRow)
    },
    async pullNotes(afterSeq, limit): Promise<RemoteNote[]> {
      return changesAfter(notes, afterSeq, limit, parseNoteRow)
    },
    async pullFolders(afterSeq, limit): Promise<RemoteFolder[]> {
      return changesAfter(folders, afterSeq, limit, parseFolderRow)
    },
    async uploadImage(id, file) {
      check()
      // A file that is already there is left as it is, like the real storage with no upsert.
      if (!files.has(id)) files.set(id, file)
    },
    async downloadImage(id) {
      check()
      const file = files.get(id)
      if (!file) throw new RemoteError('server', 'Object not found')
      return file
    },
    // Follows sync_push_image: a new picture is written as it is; an existing one only changes
    // "deleted or not", and only when the change is more recent.
    async pushImage(row): Promise<RemoteImage | PurgedAnswer> {
      check()
      const call = state.calls
      if (purgedNotes.has(row.note_id)) return { status: 'purged' }
      const found = images.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
        images.set(row.id, stored)
      } else if (row.updated_at > found.updated_at && row.deleted_at !== found.deleted_at) {
        stored = {
          ...found,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          device_id: row.device_id,
          device_name: row.device_name,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
        images.set(row.id, stored)
      }
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      const remote = parseImageRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    async pullImages(afterSeq, limit): Promise<RemoteImage[]> {
      return changesAfter(images, afterSeq, limit, parseImageRow)
    },
    async pullPurges(afterSeq, limit): Promise<RemotePurge[]> {
      check()
      return [...purgedNotes.entries()]
        .filter(([, mark]) => mark.change_seq > afterSeq)
        .sort((a, b) => a[1].change_seq - b[1].change_seq)
        .slice(0, limit)
        .map(([id, mark]) => ({ id, changeSeq: mark.change_seq }))
    },
    async removePurgedFiles() {
      check()
      for (const id of purgedFiles) files.delete(id)
      purgedFiles.clear()
      return 0
    },
    // Follows sync_purge_note.
    async purgeNote(id, deletedAt): Promise<PurgeResult> {
      check()
      const call = state.calls
      const found = notes.get(id)
      if (found) {
        if (found.deleted_at === null && found.updated_at >= deletedAt) {
          const remote = parseNoteRow(found)
          if (remote === null) throw new RemoteError('server', 'bad row')
          return { status: 'not-deleted', remote }
        }
        for (const [imageId, image] of images) {
          if (image.note_id === id) {
            images.delete(imageId)
            purgedFiles.add(imageId)
          }
        }
        notes.delete(id)
      }
      if (!purgedNotes.has(id)) purgedNotes.set(id, { change_seq: ++seq })
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      return { status: 'purged' }
    },
  }

  return {
    remote,
    state,
    notes,
    folders,
    images,
    files,
    purgedNotes,
    purgedFiles,
    // Another device writes a note straight into the server, as the SQL would.
    writeNote(row: NoteUpload) {
      const found = notes.get(row.id)
      notes.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
    // Another device sends a picture: its file and its data.
    writeImage(row: ImageUpload, file: Blob) {
      const found = images.get(row.id)
      files.set(row.id, file)
      images.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
    writeFolder(row: FolderUpload) {
      const found = folders.get(row.id)
      folders.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
  }
}
