import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Folder } from '../folders/types'
import type { NoteImage } from '../images/types'
import type {
  ChangeKind,
  ConflictRecord,
  PendingChange,
  PurgeEntry,
  ServerRevision,
  SyncStateEntry,
} from '../sync/types'
import type { Note } from './types'

export class JustNotesDatabase extends Dexie {
  notes!: EntityTable<Note, 'id'>
  folders!: EntityTable<Folder, 'id'>
  images!: EntityTable<NoteImage, 'id'>
  pending!: Table<PendingChange, [ChangeKind, string]>
  syncState!: EntityTable<SyncStateEntry, 'key'>
  serverRevisions!: Table<ServerRevision, [ChangeKind, string]>
  conflicts!: Table<ConflictRecord, [ChangeKind, string]>
  purges!: EntityTable<PurgeEntry, 'id'>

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
  }
}

export const db = new JustNotesDatabase()
