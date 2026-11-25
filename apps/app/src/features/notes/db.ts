import Dexie, { type EntityTable } from 'dexie'
import type { Note } from './types'

export class JustNotesDatabase extends Dexie {
  notes!: EntityTable<Note, 'id'>

  constructor(name = 'justnotes') {
    super(name)
    this.version(1).stores({
      notes: 'id, updatedAt',
    })
  }
}

export const db = new JustNotesDatabase()
