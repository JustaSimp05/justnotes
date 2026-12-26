import { RemoteError } from '../features/sync/remote'
import type { IndexEntry } from '../features/sync/rows'
import type { PurgedAnswer, PurgeResult, PushResult, RemoteStore } from '../features/sync/remote'
import {
  parseFolderRow,
  parseImageRow,
  parseNoteRow,
  parseNoteSubjectRow,
  parseNoteVersionRow,
  parseAttachmentRow,
  parsePinRow,
  parseScheduleRow,
  parseScheduleSubjectRow,
  parseTagRow,
} from '../features/sync/rows'
import type {
  RemoteFolder,
  RemoteImage,
  RemoteNote,
  RemoteNoteSubject,
  RemoteNoteVersion,
  RemotePin,
  RemotePurge,
  RemoteSchedule,
  RemoteScheduleSubject,
  RemoteTag,
} from '../features/sync/rows'
import type {
  FolderUpload,
  ImageUpload,
  NoteUpload,
  NoteSubjectUpload,
  NoteVersionUpload,
  AttachmentUpload,
  PinUpload,
  ScheduleSubjectUpload,
  ScheduleUpload,
  TagUpload,
} from '../features/sync/rows'

type Stored<T> = T & { user_id: string; revision: number; change_seq: number }

// A server in memory that follows the same rules as the SQL functions of supabase/migrations: it
// writes only when the device knew the latest revision, it says "saved" again for the same
// content, and otherwise it says "conflict" and writes nothing.
export function createFakeRemote() {
  const notes = new Map<string, Stored<NoteUpload>>()
  const folders = new Map<string, Stored<FolderUpload>>()
  const images = new Map<string, Stored<ImageUpload>>()
  const tags = new Map<string, Stored<TagUpload>>()
  const pins = new Map<string, Stored<PinUpload>>()
  const noteSubjects = new Map<string, Stored<NoteSubjectUpload>>()
  const noteVersions = new Map<string, Stored<NoteVersionUpload>>()
  const schedules = new Map<string, Stored<ScheduleUpload>>()
  const scheduleSubjects = new Map<string, Stored<ScheduleSubjectUpload>>()
  // The files of the pictures, by picture id.
  const files = new Map<string, Blob>()
  const attachments = new Map<string, Stored<AttachmentUpload>>()
  const attachedFiles = new Map<string, Blob>()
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
    // How many full rows were given to pulls (the index is not counted).
    rowsPulled: 0,
    // Acts like a server that was not updated for tags yet: the notes have no tag list and the
    // tags are refused.
    withoutTags: false,
    // Acts like a server that was not updated for pins yet: they are refused.
    withoutPins: false,
    // Acts like a server without the subjects of the notes.
    withoutNoteSubjects: false,
    // Acts like a server without the history of the notes.
    withoutNoteVersions: false,
    // Acts like a server without the attached files.
    withoutAttachments: false,
    // Acts like a server that was not updated for schedules yet: they are refused.
    withoutSchedules: false,
  }

  function check(): void {
    state.calls += 1
    if (state.failWith) throw state.failWith
    if (state.failOnCall === state.calls) throw new RemoteError('offline', 'lost')
  }

  function sameContent(a: object, b: object, keys: string[]): boolean {
    return keys.every(
      (key) =>
        JSON.stringify((a as Record<string, unknown>)[key]) ===
        JSON.stringify((b as Record<string, unknown>)[key]),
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
    ids?: readonly string[],
  ): T[] {
    check()
    const found = [...table.values()]
      .filter((row) =>
        ids === undefined
          ? row.change_seq > afterSeq
          : ids.includes((row as { id?: string }).id ?? ''),
      )
      .sort((a, b) => a.change_seq - b.change_seq)
      .slice(0, limit)
      .map(parse)
      .filter((row): row is T => row !== null)
    state.rowsPulled += found.length
    return found
  }

  const noteKeys = [
    'title',
    'content',
    'folder_id',
    'tag_ids',
    'created_at',
    'updated_at',
    'deleted_at',
  ]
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
      // A server without tags keeps the ones the note has and does not look at the list.
      const sent = state.withoutTags ? { ...row, tag_ids: notes.get(row.id)?.tag_ids ?? [] } : row
      // The row it answers with has no tag list either.
      return answer(call, push(notes, sent, base, noteKeys), (stored) => {
        const parsed = parseNoteRow(stored)
        return parsed && state.withoutTags ? { ...parsed, hasTags: false } : parsed
      })
    },
    // Follows sync_push_tag: a new tag is written as it is, an existing one only changes with a
    // more recent change.
    async pushTag(row): Promise<RemoteTag> {
      check()
      const call = state.calls
      if (state.withoutTags) throw new RemoteError('server', 'function not found')
      const found = tags.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
        tags.set(row.id, stored)
      } else if (row.updated_at > found.updated_at) {
        stored = {
          ...found,
          name: row.name,
          color: row.color,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          device_id: row.device_id,
          device_name: row.device_name,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
        tags.set(row.id, stored)
      }
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      const remote = parseTagRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    // Follows sync_push_note_subject.
    async pushNoteSubject(row): Promise<RemoteNoteSubject> {
      check()
      if (state.withoutNoteSubjects) throw new RemoteError('server', 'function not found')
      const found = noteSubjects.get(row.id)
      let stored = found
      if (!found || row.updated_at > found.updated_at) {
        const revision = (found?.revision ?? 0) + 1
        stored = { ...row, user_id: 'user-1', revision, change_seq: ++seq }
        noteSubjects.set(row.id, stored)
      }
      const remote = parseNoteSubjectRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    async pullNoteSubjects(afterSeq, limit, ids): Promise<RemoteNoteSubject[]> {
      if (state.withoutNoteSubjects) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(noteSubjects, afterSeq, limit, parseNoteSubjectRow, ids)
    },
    // Follows sync_push_note_version, without the limit of versions.
    async pushNoteVersion(row) {
      check()
      if (state.withoutNoteVersions) throw new RemoteError('server', 'function not found')
      if (noteVersions.has(row.id)) return
      noteVersions.set(row.id, { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq })
    },
    async pullNoteVersions(afterSeq, limit, ids): Promise<RemoteNoteVersion[]> {
      if (state.withoutNoteVersions) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(noteVersions, afterSeq, limit, parseNoteVersionRow, ids)
    },
    // Follows sync_push_pin, like the tags.
    async pushPin(row): Promise<RemotePin> {
      check()
      const call = state.calls
      if (state.withoutPins) throw new RemoteError('server', 'function not found')
      const found = pins.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
        pins.set(row.id, stored)
      } else if (row.updated_at > found.updated_at) {
        stored = {
          ...found,
          pin_rank: row.pin_rank,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          device_id: row.device_id,
          device_name: row.device_name,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
        pins.set(row.id, stored)
      }
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      const remote = parsePinRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    // Follow sync_push_schedule and sync_push_schedule_subject, like the tags.
    async pushSchedule(row): Promise<RemoteSchedule> {
      check()
      const call = state.calls
      if (state.withoutSchedules) throw new RemoteError('server', 'function not found')
      const found = schedules.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
        schedules.set(row.id, stored)
      } else if (row.updated_at > found.updated_at) {
        stored = {
          ...found,
          name: row.name,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          device_id: row.device_id,
          device_name: row.device_name,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
        schedules.set(row.id, stored)
      }
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      const remote = parseScheduleRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    async pushScheduleSubject(row): Promise<RemoteScheduleSubject> {
      check()
      const call = state.calls
      if (state.withoutSchedules) throw new RemoteError('server', 'function not found')
      const found = scheduleSubjects.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
        scheduleSubjects.set(row.id, stored)
      } else if (row.updated_at > found.updated_at) {
        stored = {
          ...row,
          user_id: found.user_id,
          created_at: found.created_at,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
        scheduleSubjects.set(row.id, stored)
      }
      if (state.loseAnswerOnCall === call) throw new RemoteError('offline', 'answer lost')
      const remote = parseScheduleSubjectRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    async pullIndex(table, afterSeq, upToSeq): Promise<IndexEntry[]> {
      check()
      const source = {
        notes,
        folders,
        tags,
        pins,
        schedules,
        schedule_subjects: scheduleSubjects,
        note_subjects: noteSubjects,
        note_versions: noteVersions,
        attachments,
      }[table] as Map<string, { id?: string; revision: number; change_seq: number }>
      return [...source.values()]
        .filter((row) => row.change_seq > afterSeq && row.change_seq <= upToSeq)
        .sort((a, b) => a.change_seq - b.change_seq)
        .flatMap((row) =>
          typeof row.id === 'string'
            ? [{ id: row.id, revision: row.revision, changeSeq: row.change_seq }]
            : [],
        )
    },
    async pullSchedules(afterSeq, limit, ids): Promise<RemoteSchedule[]> {
      if (state.withoutSchedules) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(schedules, afterSeq, limit, parseScheduleRow, ids)
    },
    async pullScheduleSubjects(afterSeq, limit, ids): Promise<RemoteScheduleSubject[]> {
      if (state.withoutSchedules) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(scheduleSubjects, afterSeq, limit, parseScheduleSubjectRow, ids)
    },
    async pullPins(afterSeq, limit, ids): Promise<RemotePin[]> {
      if (state.withoutPins) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(pins, afterSeq, limit, parsePinRow, ids)
    },
    async pullTags(afterSeq, limit, ids): Promise<RemoteTag[]> {
      if (state.withoutTags) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(tags, afterSeq, limit, parseTagRow, ids)
    },
    async pushFolder(row, base) {
      check()
      const call = state.calls
      return answer(call, push(folders, row, base, folderKeys), parseFolderRow)
    },
    async pullNotes(afterSeq, limit, ids): Promise<RemoteNote[]> {
      const rows = changesAfter(notes, afterSeq, limit, parseNoteRow, ids)
      // A server without tags has no list in its rows.
      return state.withoutTags ? rows.map((row) => ({ ...row, hasTags: false })) : rows
    },
    async pullFolders(afterSeq, limit, ids): Promise<RemoteFolder[]> {
      return changesAfter(folders, afterSeq, limit, parseFolderRow, ids)
    },
    async uploadAttachment(id, file) {
      check()
      if (state.withoutAttachments) throw new RemoteError('server', 'Bucket not found')
      if (!attachedFiles.has(id)) attachedFiles.set(id, file)
    },
    async downloadAttachment(id) {
      check()
      const file = attachedFiles.get(id)
      if (!file) throw new RemoteError('server', 'Object not found')
      return file
    },
    // Follows sync_push_attachment.
    async pushAttachment(row) {
      check()
      if (purgedNotes.has(row.note_id)) return { status: 'purged' as const }
      const found = attachments.get(row.id)
      let stored = found
      if (!found) {
        stored = { ...row, user_id: 'user-1', revision: 1, change_seq: ++seq }
      } else if (row.updated_at > found.updated_at && row.deleted_at !== found.deleted_at) {
        stored = {
          ...found,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          revision: found.revision + 1,
          change_seq: ++seq,
        }
      }
      attachments.set(row.id, stored!)
      const remote = parseAttachmentRow(stored)
      if (remote === null) throw new RemoteError('server', 'bad row')
      return remote
    },
    async pullAttachments(afterSeq, limit) {
      if (state.withoutAttachments) {
        check()
        throw new RemoteError('server', 'relation does not exist')
      }
      return changesAfter(attachments, afterSeq, limit, parseAttachmentRow)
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
    tags,
    pins,
    schedules,
    scheduleSubjects,
    files,
    attachments,
    attachedFiles,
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
    // Another device sends a schedule or a subject.
    writeSchedule(row: ScheduleUpload) {
      const found = schedules.get(row.id)
      schedules.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
    writeScheduleSubject(row: ScheduleSubjectUpload) {
      const found = scheduleSubjects.get(row.id)
      scheduleSubjects.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
    writePin(row: PinUpload) {
      const found = pins.get(row.id)
      pins.set(row.id, {
        ...row,
        user_id: 'user-1',
        revision: (found?.revision ?? 0) + 1,
        change_seq: ++seq,
      })
    },
    writeTag(row: TagUpload) {
      const found = tags.get(row.id)
      tags.set(row.id, {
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
