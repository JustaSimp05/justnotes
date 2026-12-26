import type {
  DeviceInfo,
  FolderUpload,
  ImageUpload,
  IndexEntry,
  NoteUpload,
  RemoteFolder,
  RemoteImage,
  RemoteNote,
  NoteSubjectUpload,
  NoteVersionUpload,
  AttachmentUpload,
  PinUpload,
  RemoteNoteSubject,
  RemoteNoteVersion,
  RemoteAttachment,
  RemotePin,
  RemoteSchedule,
  RemoteScheduleSubject,
  ScheduleSubjectUpload,
  ScheduleUpload,
  RemotePurge,
  RemoteTag,
  TagUpload,
} from './rows'

// The answer to sending a note or a folder.
//   saved     it is on the server now; `remote` is how the server has it
//   conflict  the server has another version that this device did not know; nothing was written
export type PushResult<T> = { status: 'saved'; remote: T } | { status: 'conflict'; remote: T }

// The answer to deleting a note for good.
//   purged       it is gone from the server (or it never was there), and the mark is written
//   not-deleted  the server has a version that is not in the trash and is not older than the
//                moment of the deletion (it was brought back elsewhere): nothing was deleted
export type PurgeResult = { status: 'purged' } | { status: 'not-deleted'; remote: RemoteNote }

// The answer when the note (or the note of the picture) was deleted for good: it is not accepted
// again, even by a device that still has it.
export type PurgedAnswer = { status: 'purged' }

export type RemoteErrorKind =
  // No internet, or the server cannot be reached. Try again later.
  | 'offline'
  // Nobody is signed in, or the session is not valid any more.
  | 'auth'
  // The server answered something that was not expected.
  | 'server'

export class RemoteError extends Error {
  readonly kind: RemoteErrorKind
  // The server refused because what was sent is already there.
  readonly duplicate: boolean

  constructor(kind: RemoteErrorKind, message: string, duplicate = false) {
    super(message)
    this.name = 'RemoteError'
    this.kind = kind
    this.duplicate = duplicate
  }
}

// The tables that are asked for by the place in the order of changes, with the full rows.
export type PullTable =
  | 'notes'
  | 'folders'
  | 'tags'
  | 'pins'
  | 'note_subjects'
  | 'note_versions'
  | 'attachments'
  | 'schedules'
  | 'schedule_subjects'

// What the sync needs from the server. The app uses Supabase; tests use a fake one.
export type RemoteStore = {
  pushNote: (
    row: NoteUpload,
    baseRevision: number,
  ) => Promise<PushResult<RemoteNote> | PurgedAnswer>
  pushFolder: (row: FolderUpload, baseRevision: number) => Promise<PushResult<RemoteFolder>>
  // Sends a tag. It never conflicts: the server keeps the most recent change and answers with the
  // tag as it is there after the call.
  pushTag: (row: TagUpload) => Promise<RemoteTag>
  pullTags: (afterSeq: number, limit: number, ids?: readonly string[]) => Promise<RemoteTag[]>
  // Sends the subject of a note. Like a pin, the most recent change wins.
  pushNoteSubject: (row: NoteSubjectUpload) => Promise<RemoteNoteSubject>
  pullNoteSubjects: (
    afterSeq: number,
    limit: number,
    ids?: readonly string[],
  ) => Promise<RemoteNoteSubject[]>
  // The content of an attached file, and its data.
  uploadAttachment: (id: string, file: Blob) => Promise<void>
  downloadAttachment: (id: string) => Promise<Blob>
  pushAttachment: (row: AttachmentUpload) => Promise<RemoteAttachment | { status: 'purged' }>
  pullAttachments: (afterSeq: number, limit: number) => Promise<RemoteAttachment[]>
  // Sends a version of a note. It never conflicts: it is written once.
  pushNoteVersion: (row: NoteVersionUpload) => Promise<void>
  pullNoteVersions: (
    afterSeq: number,
    limit: number,
    ids?: readonly string[],
  ) => Promise<RemoteNoteVersion[]>
  // Sends a pinned note. Like a tag, it never conflicts: the most recent change wins and the
  // answer is the pin as it is on the server after the call.
  pushPin: (row: PinUpload) => Promise<RemotePin>
  pullPins: (afterSeq: number, limit: number, ids?: readonly string[]) => Promise<RemotePin[]>
  // Sends a schedule and a subject of one. Like a tag, neither conflicts: the most recent change
  // wins and the answer is the row as it is on the server after the call.
  pushSchedule: (row: ScheduleUpload) => Promise<RemoteSchedule>
  pullSchedules: (
    afterSeq: number,
    limit: number,
    ids?: readonly string[],
  ) => Promise<RemoteSchedule[]>
  pushScheduleSubject: (row: ScheduleSubjectUpload) => Promise<RemoteScheduleSubject>
  pullScheduleSubjects: (
    afterSeq: number,
    limit: number,
    ids?: readonly string[],
  ) => Promise<RemoteScheduleSubject[]>
  // What changed on the server after that place in the order of changes, oldest first, at most
  // `limit` rows. Rows that are not valid are left out. With `ids`, only the rows with those ids
  // are given (and `afterSeq` is not looked at).
  pullNotes: (afterSeq: number, limit: number, ids?: readonly string[]) => Promise<RemoteNote[]>
  pullFolders: (afterSeq: number, limit: number, ids?: readonly string[]) => Promise<RemoteFolder[]>
  // Only the id and the version of the rows of a table that are after `afterSeq` and up to
  // `upToSeq` in the order of changes. It is a few bytes per row: it tells which of them this
  // device does not have yet, so only those are asked for in full.
  pullIndex: (table: PullTable, afterSeq: number, upToSeq: number) => Promise<IndexEntry[]>
  // Puts the file of a picture in the storage of the server. A file that is already there (a
  // retry) counts as done: files never change, so there is nothing to overwrite.
  uploadImage: (id: string, file: Blob) => Promise<void>
  // The file of a picture. Fails with a 'server' error when it is not there.
  downloadImage: (id: string) => Promise<Blob>
  // Sends the data of a picture. It never conflicts: the server keeps the most recent change of
  // "deleted or not" and answers with the picture as it is there after the call.
  pushImage: (row: ImageUpload) => Promise<RemoteImage | PurgedAnswer>
  pullImages: (afterSeq: number, limit: number) => Promise<RemoteImage[]>
  // The notes that were deleted for good on some device after that place in the order of
  // changes, oldest first, at most `limit`.
  pullPurges: (afterSeq: number, limit: number) => Promise<RemotePurge[]>
  // Removes from the storage the files of the pictures of notes that were deleted for good. It
  // goes through the whole list. Returns 0 when none is left, or 1 when it stopped before the end
  // and has to be called again.
  removePurgedFiles: () => Promise<number>
  // Deletes a note of the trash for good, with the data of its pictures.
  purgeNote: (
    id: string,
    deletedAt: number,
    purgedAt: number,
    device: DeviceInfo,
  ) => Promise<PurgeResult>
}
