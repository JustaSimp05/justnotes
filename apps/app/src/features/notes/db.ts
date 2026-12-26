import type { Attachment } from '../attachments/types'
import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Folder } from '../folders/types'
import type { Pin } from '../pins/types'
import type { RestorePoint } from '../restorePoints/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import type { VersionEntry } from '../updates/versionHistory'
import type { NoteImage } from '../images/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { NoteVersion } from '../history/types'
import type {
  ChangeKind,
  ConflictRecord,
  PendingChange,
  PurgeEntry,
  ServerRevision,
  SyncStateEntry,
} from '../sync/types'
import type { Note } from './types'

// The colors the folders could have before any color could be chosen, as they were then. It is
// copied here on purpose: a migration must not change when the palette of the app does.
const COLORS_BEFORE_VERSION_9: Record<string, string> = {
  red: '#dc2626',
  orange: '#ea580c',
  green: '#16a34a',
  teal: '#0d9488',
  blue: '#2563eb',
  violet: '#7c3aed',
  pink: '#db2777',
  gray: '#6b7280',
}

export class JustNotesDatabase extends Dexie {
  notes!: EntityTable<Note, 'id'>
  folders!: EntityTable<Folder, 'id'>
  images!: EntityTable<NoteImage, 'id'>
  pending!: Table<PendingChange, [ChangeKind, string]>
  syncState!: EntityTable<SyncStateEntry, 'key'>
  serverRevisions!: Table<ServerRevision, [ChangeKind, string]>
  conflicts!: Table<ConflictRecord, [ChangeKind, string]>
  purges!: EntityTable<PurgeEntry, 'id'>
  tags!: EntityTable<Tag, 'id'>
  pins!: EntityTable<Pin, 'noteId'>
  noteSubjects!: EntityTable<NoteSubject, 'noteId'>
  noteVersions!: EntityTable<NoteVersion, 'id'>
  attachments!: EntityTable<Attachment, 'id'>
  versionHistory!: EntityTable<VersionEntry, 'version'>
  schedules!: EntityTable<Schedule, 'id'>
  scheduleSubjects!: EntityTable<ScheduleSubject, 'id'>
  restorePoints!: EntityTable<RestorePoint, 'id'>

  constructor(name = 'justnotes') {
    super(name)
    this.version(1).stores({
      notes: 'id, updatedAt',
    })
    this.version(2).stores({
      folders: 'id, updatedAt',
    })
    this.version(3)
      .stores({
        notes: 'id, updatedAt',
      })
      .upgrade((tx) =>
        tx
          .table('notes')
          .toCollection()
          .modify((note) => {
            if (note.folderId === undefined) note.folderId = null
          }),
      )
    // Pictures of the notes. `deletedAt` is not indexed, like in the other tables.
    this.version(4).stores({
      images: 'id, noteId',
    })
    // What is waiting to be sent to the account, and facts about the sync of this device.
    this.version(5).stores({
      pending: '[kind+id]',
      syncState: 'key',
    })
    // The revision of each note and folder that this device last saw on the server.
    this.version(6).stores({
      serverRevisions: '[kind+id]',
    })
    // The version of the server of each note or folder that changed on two devices.
    this.version(7).stores({
      conflicts: '[kind+id]',
    })
    // The notes deleted for good that the server has not been told about yet.
    this.version(8).stores({
      purges: 'id',
    })
    // The color of a folder is a hex (any color can be chosen), not the name of a color.
    this.version(9)
      .stores({
        folders: 'id, updatedAt',
      })
      .upgrade((tx) =>
        tx
          .table('folders')
          .toCollection()
          .modify((folder) => {
            const hex = COLORS_BEFORE_VERSION_9[folder.color]
            if (hex !== undefined) folder.color = hex
          }),
      )
    // Tags, and the tags of each note (an index on every id, to find the notes of a tag).
    this.version(10)
      .stores({
        notes: 'id, updatedAt, *tagIds',
        tags: 'id, updatedAt',
      })
      .upgrade((tx) =>
        tx
          .table('notes')
          .toCollection()
          .modify((note) => {
            if (note.tagIds === undefined) note.tagIds = []
          }),
      )
    // The versions of the app that ran on this device, for the history of what changed.
    this.version(11).stores({ versionHistory: 'version, firstRunAt' })
    // The pinned notes. A new table: no note, folder or tag is touched.
    this.version(12).stores({ pins: 'noteId' })
    // The schedules and their subjects. Two new tables: no note, folder, tag or picture is touched.
    // `deletedAt` is not indexed, like in the other tables.
    this.version(13).stores({
      schedules: 'id, updatedAt',
      scheduleSubjects: 'id, scheduleId, updatedAt',
    })
    // The restore points the app makes by itself. One new table, only on this device (it is not
    // synced): no note, folder, tag, picture, pin or schedule is touched.
    this.version(14).stores({ restorePoints: 'id, createdAt' })
    // The subject of each note. A new table: nothing that is already kept is touched.
    this.version(15).stores({ noteSubjects: 'noteId, subjectId' })
    // The history of the notes. A new table: nothing that is already kept is touched.
    this.version(16).stores({ noteVersions: 'id, noteId' })
    // The files attached to the notes. A new table: nothing that is already kept is touched.
    this.version(17).stores({ attachments: 'id, noteId' })
  }
}

export const db = new JustNotesDatabase()
