import Dexie, { type EntityTable } from 'dexie'
import type { Folder } from '../folders/types'
import type { NoteImage } from '../images/types'
import type { Note } from './types'

export class JustNotesDatabase extends Dexie {
  notes!: EntityTable<Note, 'id'>
  folders!: EntityTable<Folder, 'id'>
  images!: EntityTable<NoteImage, 'id'>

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
  }
}

export const db = new JustNotesDatabase()
