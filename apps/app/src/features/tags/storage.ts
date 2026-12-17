import { db } from '../notes/db'
import type { Note } from '../notes/types'
import { sameTagName } from './tag'
import type { Tag } from './types'

export async function saveTag(tag: Tag): Promise<void> {
  await db.tags.put(tag)
}

export async function getTag(id: string): Promise<Tag | undefined> {
  return db.tags.get(id)
}

// The tags that exist, in alphabetical order (capital letters and accents do not count).
export async function listTags(): Promise<Tag[]> {
  const tags = await db.tags.toArray()
  return tags
    .filter((tag) => tag.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

// The tag with that name, if there is one (see sameTagName).
export async function findTagByName(name: string): Promise<Tag | undefined> {
  return (await listTags()).find((tag) => sameTagName(tag.name, name))
}

// The notes that have the tag and are not in the trash, the ones changed last first.
export async function listNotesWithTag(tagId: string): Promise<Note[]> {
  const notes = await db.notes.where('tagIds').equals(tagId).toArray()
  return notes.filter((note) => note.deletedAt === null).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function countNotesWithTag(tagId: string): Promise<number> {
  return (await listNotesWithTag(tagId)).length
}
