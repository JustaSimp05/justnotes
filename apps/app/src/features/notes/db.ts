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
  }
}

export const db = new JustNotesDatabase()
