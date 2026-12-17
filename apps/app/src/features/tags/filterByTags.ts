import type { Note } from '../notes/types'
import type { Tag } from './types'

// The notes that have every one of the tags (the more tags, the fewer notes). With no tags, all of
// them, as they came.
export function filterByTags(notes: readonly Note[], tagIds: readonly string[]): Note[] {
  if (tagIds.length === 0) return [...notes]
  return notes.filter((note) => tagIds.every((id) => note.tagIds.includes(id)))
}

// The chosen tags that still exist: one that was deleted in the meantime no longer filters.
export function existingTagIds(chosen: readonly string[], tags: readonly Tag[]): string[] {
  return chosen.filter((id) => tags.some((tag) => tag.id === id))
}

// Puts a tag in the choice, or takes it out if it was there.
export function toggleTagId(chosen: readonly string[], id: string): string[] {
  return chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]
}
