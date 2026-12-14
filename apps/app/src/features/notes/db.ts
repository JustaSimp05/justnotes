import Dexie, { type EntityTable } from 'dexie'
import type { Folder } from '../folders/types'
import type { Note } from './types'

export class JustNotesDatabase extends Dexie {
  notes!: EntityTable<Note, 'id'>
  folders!: EntityTable<Folder, 'id'>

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
  }
}

export const db = new JustNotesDatabase()
