import { normalizeHex } from '../colors/colors'
import { db } from '../notes/db'
import { getNote, saveNote } from '../notes/storage'
import type { Note } from '../notes/types'
import {
  cleanTagName,
  createTag,
  markTagDeleted,
  MAX_TAGS_PER_NOTE,
  recolorTag,
  renameTag,
  sameTagName,
  withoutTag,
  withTag,
  withTagReplaced,
} from './tag'
import { findTagByName, getTag, listTags, saveTag } from './storage'
import type { Tag } from './types'

export type TagResult =
  { ok: true; tag: Tag } | { ok: false; reason: 'empty-name' | 'duplicate' | 'not-found' }

export type NoteTagResult =
  | { ok: true; tag: Tag; note: Note }
  | { ok: false; reason: 'empty-name' | 'not-found' | 'too-many' }

// Makes a tag. A name that another tag already has is refused (see sameTagName).
export async function createTagNamed(name: string, color?: string): Promise<TagResult> {
  const cleaned = cleanTagName(name)
  if (cleaned === '') return { ok: false, reason: 'empty-name' }
  return db.transaction('rw', db.tags, db.pending, async () => {
    if (await findTagByName(cleaned)) return { ok: false, reason: 'duplicate' } as const
    const hex = color === undefined ? undefined : (normalizeHex(color) ?? undefined)
    const tag = createTag({ name: cleaned, color: hex })
    await saveTag(tag)
    return { ok: true, tag } as const
  })
}

// Changes the name of a tag. It can take other capital letters or accents ("trip" to "Trip"), but
// not the name of another tag.
export async function renameTagNamed(
  id: string,
  name: string,
  now: number = Date.now(),
): Promise<TagResult> {
  const cleaned = cleanTagName(name)
  if (cleaned === '') return { ok: false, reason: 'empty-name' }
  return db.transaction('rw', db.tags, db.pending, async () => {
    const tag = await getTag(id)
    if (!tag || tag.deletedAt !== null) return { ok: false, reason: 'not-found' } as const
    const others = (await listTags()).filter((other) => other.id !== id)
    if (others.some((other) => sameTagName(other.name, cleaned))) {
      return { ok: false, reason: 'duplicate' } as const
    }
    const renamed = renameTag(tag, cleaned, now)
    await saveTag(renamed)
    return { ok: true, tag: renamed } as const
  })
}

// Changes the color of a tag. Any color is taken, written as hex; anything else is refused.
export async function changeTagColor(
  id: string,
  color: string,
  now: number = Date.now(),
): Promise<Tag | undefined> {
  const hex = normalizeHex(color)
  if (hex === null) return undefined
  const tag = await getTag(id)
  if (!tag || tag.deletedAt !== null) return undefined
  const updated = recolorTag(tag, hex, now)
  await saveTag(updated)
  return updated
}

// Puts a tag on a note. A note that is in the trash does not take tags, and a note has no more than
// MAX_TAGS_PER_NOTE.
export async function addTagToNote(
  noteId: string,
  tagId: string,
  now: number = Date.now(),
): Promise<NoteTagResult> {
  return db.transaction('rw', db.notes, db.tags, db.pending, async () => {
    const note = await getNote(noteId)
    const tag = await getTag(tagId)
    if (!note || note.deletedAt !== null || !tag || tag.deletedAt !== null) {
      return { ok: false, reason: 'not-found' } as const
    }
    if (!note.tagIds.includes(tagId) && note.tagIds.length >= MAX_TAGS_PER_NOTE) {
      return { ok: false, reason: 'too-many' } as const
    }
    const updated = withTag(note, tagId, now)
    if (updated !== note) await saveNote(updated)
    return { ok: true, tag, note: updated } as const
  })
}

// Puts the tag with that name on a note, making the tag first if there is none yet. This is what
// typing a tag in a note does.
export async function addTagNamedToNote(
  noteId: string,
  name: string,
  now: number = Date.now(),
): Promise<NoteTagResult> {
  const cleaned = cleanTagName(name)
  if (cleaned === '') return { ok: false, reason: 'empty-name' }
  return db.transaction('rw', db.notes, db.tags, db.pending, async () => {
    const note = await getNote(noteId)
    if (!note || note.deletedAt !== null) return { ok: false, reason: 'not-found' } as const
    const existing = await findTagByName(cleaned)
    let tag = existing
    if (!tag) {
      if (note.tagIds.length >= MAX_TAGS_PER_NOTE) return { ok: false, reason: 'too-many' } as const
      tag = createTag({ name: cleaned }, now)
      await saveTag(tag)
    }
    return addTagToNote(noteId, tag.id, now)
  })
}

// Takes a tag off a note. The tag itself stays, even if no note has it any more.
export async function removeTagFromNote(
  noteId: string,
  tagId: string,
  now: number = Date.now(),
): Promise<Note | undefined> {
  return db.transaction('rw', db.notes, db.pending, async () => {
    const note = await getNote(noteId)
    if (!note || note.deletedAt !== null) return undefined
    const updated = withoutTag(note, tagId, now)
    if (updated !== note) await saveNote(updated)
    return updated
  })
}

// Deletes a tag and takes it off every note that had it, also the ones in the trash, so no note
// keeps the id of a tag that is gone. The notes keep everything else. Returns how many notes had
// it, or undefined when there was no such tag.
export async function deleteTag(
  id: string,
  now: number = Date.now(),
): Promise<{ tag: Tag; notes: number } | undefined> {
  return db.transaction('rw', db.tags, db.notes, db.pending, async () => {
    const tag = await getTag(id)
    if (!tag || tag.deletedAt !== null) return undefined
    const deleted = markTagDeleted(tag, now)
    await saveTag(deleted)
    const holders = await db.notes.where('tagIds').equals(id).toArray()
    for (const note of holders) await saveNote(withoutTag(note, id, now))
    return { tag: deleted, notes: holders.filter((note) => note.deletedAt === null).length }
  })
}

export type MergeTagsResult =
  { ok: true; target: Tag; notes: number } | { ok: false; reason: 'not-found' | 'same' }

// Joins a tag into another: every note that had the first one gets the second one in its place
// (the trash too, so a restored note is not left with a tag that is gone), and the first tag is
// deleted. The second keeps its name and color. All of it happens or none of it does. Returns how
// many notes that can be seen had the first tag.
export async function mergeTags(
  fromId: string,
  intoId: string,
  now: number = Date.now(),
): Promise<MergeTagsResult> {
  if (fromId === intoId) return { ok: false, reason: 'same' }
  return db.transaction('rw', db.tags, db.notes, db.pending, async () => {
    const from = await getTag(fromId)
    const target = await getTag(intoId)
    if (!from || from.deletedAt !== null || !target || target.deletedAt !== null) {
      return { ok: false, reason: 'not-found' } as const
    }
    const holders = await db.notes.where('tagIds').equals(fromId).toArray()
    for (const note of holders) await saveNote(withTagReplaced(note, fromId, intoId, now))
    await saveTag(markTagDeleted(from, now))
    return {
      ok: true,
      target,
      notes: holders.filter((note) => note.deletedAt === null).length,
    } as const
  })
}
