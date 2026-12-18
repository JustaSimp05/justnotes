import { fold } from '../search/search'
import type { Note } from '../notes/types'
import type { Tag, TagInput } from './types'

// The longest name a tag can have, and the most tags a note can have.
export const MAX_TAG_NAME_LENGTH = 40
export const MAX_TAGS_PER_NOTE = 20

// The name as it is kept: no spaces around or repeated, no "#" at the start (a tag can be written
// like #trip), and not longer than MAX_TAG_NAME_LENGTH letters.
export function cleanTagName(name: string): string {
  const text = name.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim()
  return Array.from(text).slice(0, MAX_TAG_NAME_LENGTH).join('').trimEnd()
}

// Whether two names are the same tag: capital letters and accents do not matter ("Café" and
// "cafe" are one). A name with nothing in it is not the same as anything.
export function sameTagName(a: string, b: string): boolean {
  const first = fold(cleanTagName(a))
  return first !== '' && first === fold(cleanTagName(b))
}

// How many of the notes have each tag (the ids of tags that no note has are not in it).
export function countNotesPerTag(notes: readonly Note[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const note of notes) {
    for (const id of new Set(note.tagIds)) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

export function createTag(
  input: TagInput = {},
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): Tag {
  return {
    id,
    name: input.name ?? '',
    ...(input.color !== undefined ? { color: input.color } : {}),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
}

export function renameTag(tag: Tag, name: string, now: number = Date.now()): Tag {
  return { ...tag, name, updatedAt: now }
}

export function recolorTag(tag: Tag, color: string, now: number = Date.now()): Tag {
  return { ...tag, color, updatedAt: now }
}

export function markTagDeleted(tag: Tag, now: number = Date.now()): Tag {
  return { ...tag, deletedAt: now, updatedAt: now }
}

// The note with the tag added. A note that already has it comes back as it was, with the same
// time of change.
export function withTag(note: Note, tagId: string, now: number = Date.now()): Note {
  if (note.tagIds.includes(tagId)) return note
  return { ...note, tagIds: [...note.tagIds, tagId], updatedAt: now }
}

export function withoutTag(note: Note, tagId: string, now: number = Date.now()): Note {
  if (!note.tagIds.includes(tagId)) return note
  return { ...note, tagIds: note.tagIds.filter((id) => id !== tagId), updatedAt: now }
}

// The note with one tag changed for another, in the same place of its list. A note that already
// has the new tag just loses the old one, so no tag is on a note twice. A note without the old
// tag comes back as it was.
export function withTagReplaced(
  note: Note,
  fromId: string,
  toId: string,
  now: number = Date.now(),
): Note {
  if (!note.tagIds.includes(fromId)) return note
  const tagIds = note.tagIds
    .map((id) => (id === fromId ? toId : id))
    .filter((id, index, all) => all.indexOf(id) === index)
  return { ...note, tagIds, updatedAt: now }
}
