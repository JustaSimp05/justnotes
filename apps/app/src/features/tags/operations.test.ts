import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { getNote } from '../notes/storage'
import { listPending } from '../sync/pending'
import {
  addTagNamedToNote,
  addTagToNote,
  changeTagColor,
  createTagNamed,
  deleteTag,
  mergeTags,
  removeTagFromNote,
  renameTagNamed,
} from './operations'
import { MAX_TAGS_PER_NOTE } from './tag'
import { countNotesWithTag, findTagByName, getTag, listNotesWithTag, listTags } from './storage'
import { getTagColor } from './tagStyle'

beforeEach(async () => {
  await db.notes.clear()
  await db.tags.clear()
  await db.pending.clear()
})

async function tagNamed(name: string) {
  const result = await createTagNamed(name)
  if (!result.ok) throw new Error(result.reason)
  return result.tag
}

describe('createTagNamed', () => {
  it('makes a tag with the name cleaned up', async () => {
    const result = await createTagNamed('  #Big   trip ')
    expect(result).toMatchObject({ ok: true, tag: { name: 'Big trip', deletedAt: null } })
    expect(await listTags()).toHaveLength(1)
  })

  it('refuses an empty name', async () => {
    expect(await createTagNamed('  # ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await listTags()).toEqual([])
  })

  it('refuses a name that another tag has, whatever the capital letters or accents', async () => {
    await tagNamed('Café')
    expect(await createTagNamed('#CAFE')).toEqual({ ok: false, reason: 'duplicate' })
    expect(await listTags()).toHaveLength(1)
  })

  it('keeps the color that was given, as #rrggbb, and ignores one that is not a color', async () => {
    const withColor = await createTagNamed('a', 'C580BB')
    expect(withColor.ok && withColor.tag.color).toBe('#c580bb')
    const noColor = await createTagNamed('b', 'blue')
    expect(noColor.ok && noColor.tag.color).toBeUndefined()
  })

  it('lets a name that was deleted be used again', async () => {
    const tag = await tagNamed('trip')
    await deleteTag(tag.id)
    expect((await createTagNamed('trip')).ok).toBe(true)
  })
})

describe('renameTagNamed', () => {
  it('renames and refreshes the time of change', async () => {
    const tag = await tagNamed('trip')
    const result = await renameTagNamed(tag.id, ' #travel ', 5000)
    expect(result).toMatchObject({ ok: true, tag: { name: 'travel', updatedAt: 5000 } })
    expect((await getTag(tag.id))?.name).toBe('travel')
  })

  it('lets a tag take other capital letters', async () => {
    const tag = await tagNamed('trip')
    expect((await renameTagNamed(tag.id, 'Trip')).ok).toBe(true)
  })

  it('refuses the name of another tag, an empty name and a tag that is not there', async () => {
    const trip = await tagNamed('trip')
    await tagNamed('work')
    expect(await renameTagNamed(trip.id, 'WORK')).toEqual({ ok: false, reason: 'duplicate' })
    expect(await renameTagNamed(trip.id, ' ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await renameTagNamed('missing', 'x')).toEqual({ ok: false, reason: 'not-found' })
  })

  it('does not rename a tag that was deleted', async () => {
    const tag = await tagNamed('trip')
    await deleteTag(tag.id)
    expect(await renameTagNamed(tag.id, 'x')).toEqual({ ok: false, reason: 'not-found' })
  })
})

describe('changeTagColor', () => {
  it('saves any color, even a yellow, as #rrggbb', async () => {
    const tag = await tagNamed('trip')
    expect((await changeTagColor(tag.id, '#FACC15', 2000))?.color).toBe('#facc15')
    expect((await getTag(tag.id))?.updatedAt).toBe(2000)
  })

  it('refuses what is not a color, and a tag that is not there or was deleted', async () => {
    const tag = await tagNamed('trip')
    expect(await changeTagColor(tag.id, 'blue')).toBeUndefined()
    expect(await changeTagColor('missing', '#ffffff')).toBeUndefined()
    await deleteTag(tag.id)
    expect(await changeTagColor(tag.id, '#ffffff')).toBeUndefined()
  })

  it('gives the color a tag has, or one of its own when none was chosen', async () => {
    const tag = await tagNamed('trip')
    expect(getTagColor(tag)).toMatch(/^#[0-9a-f]{6}$/)
    expect(getTagColor(tag)).toBe(getTagColor(tag))
    expect(getTagColor({ id: tag.id, color: '#c580bb' })).toBe('#c580bb')
  })
})

describe('the tags of a note', () => {
  it('puts a tag on a note and finds the note by the tag', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    const result = await addTagToNote(note.id, tag.id, 5000)
    expect(result).toMatchObject({ ok: true, note: { tagIds: [tag.id], updatedAt: 5000 } })
    expect((await getNote(note.id))?.tagIds).toEqual([tag.id])
    expect((await listNotesWithTag(tag.id)).map((n) => n.id)).toEqual([note.id])
    expect(await countNotesWithTag(tag.id)).toBe(1)
  })

  it('does not change the note when it already has the tag', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    await addTagToNote(note.id, tag.id, 5000)
    await addTagToNote(note.id, tag.id, 9000)
    expect((await getNote(note.id))?.updatedAt).toBe(5000)
  })

  it('writes the note down as a change to send', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    await db.pending.clear()
    await addTagToNote(note.id, tag.id)
    expect(await listPending()).toEqual([expect.objectContaining({ kind: 'note', id: note.id })])
  })

  it('refuses a note or a tag that is not there, and a note in the trash', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    expect(await addTagToNote('missing', tag.id)).toEqual({ ok: false, reason: 'not-found' })
    expect(await addTagToNote(note.id, 'missing')).toEqual({ ok: false, reason: 'not-found' })
    await deleteNote(note.id)
    expect(await addTagToNote(note.id, tag.id)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('refuses a tag that was deleted', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    await deleteTag(tag.id)
    expect(await addTagToNote(note.id, tag.id)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('does not let a note have more than the limit', async () => {
    const note = await addNote({ title: 'A' })
    for (let i = 0; i < MAX_TAGS_PER_NOTE; i += 1) {
      const result = await addTagNamedToNote(note.id, `tag ${i}`)
      expect(result.ok).toBe(true)
    }
    expect(await addTagNamedToNote(note.id, 'one more')).toEqual({ ok: false, reason: 'too-many' })
    expect(await findTagByName('one more')).toBeUndefined()
    // Another tag that exists is refused the same way, and one the note has is not a problem.
    const other = await tagNamed('other')
    expect(await addTagToNote(note.id, other.id)).toEqual({ ok: false, reason: 'too-many' })
    expect((await addTagNamedToNote(note.id, 'tag 3')).ok).toBe(true)
  })

  it('takes a tag off, and the tag stays', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    await addTagToNote(note.id, tag.id)
    const updated = await removeTagFromNote(note.id, tag.id, 9000)
    expect(updated).toMatchObject({ tagIds: [], updatedAt: 9000 })
    expect(await getTag(tag.id)).toBeDefined()
    expect(await listTags()).toHaveLength(1)
  })

  it('does not touch a note that does not have the tag', async () => {
    const note = await addNote({ title: 'A' })
    const same = await removeTagFromNote(note.id, 'nothing', 9000)
    expect(same?.updatedAt).toBe(note.updatedAt)
  })
})

describe('addTagNamedToNote', () => {
  it('makes the tag when it does not exist and puts it on the note', async () => {
    const note = await addNote({ title: 'A' })
    const result = await addTagNamedToNote(note.id, '#New idea')
    expect(result).toMatchObject({ ok: true, tag: { name: 'New idea' } })
    expect((await getNote(note.id))?.tagIds).toHaveLength(1)
    expect(await listTags()).toHaveLength(1)
  })

  it('uses the tag that already has that name, whatever the capital letters or accents', async () => {
    const first = await addNote({ title: 'A' })
    const second = await addNote({ title: 'B' })
    await addTagNamedToNote(first.id, 'Café')
    const result = await addTagNamedToNote(second.id, 'cafe')
    expect(result.ok).toBe(true)
    expect(await listTags()).toHaveLength(1)
    expect(await countNotesWithTag(result.ok ? result.tag.id : '')).toBe(2)
  })

  it('refuses an empty name and a note that is not there, without making a tag', async () => {
    const note = await addNote({ title: 'A' })
    expect(await addTagNamedToNote(note.id, ' # ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await addTagNamedToNote('missing', 'trip')).toEqual({ ok: false, reason: 'not-found' })
    expect(await listTags()).toEqual([])
  })
})

describe('deleteTag', () => {
  it('deletes the tag and takes it off every note, keeping the rest of them', async () => {
    const first = await addNote({ title: 'A', content: 'text A' })
    const second = await addNote({ title: 'B' })
    const alone = await addNote({ title: 'C' })
    const trip = await tagNamed('trip')
    const work = await tagNamed('work')
    await addTagToNote(first.id, trip.id)
    await addTagToNote(first.id, work.id)
    await addTagToNote(second.id, trip.id)
    await addTagToNote(alone.id, work.id)

    const aloneBefore = await getNote(alone.id)
    const result = await deleteTag(trip.id, 9000)

    expect(result).toMatchObject({ notes: 2, tag: { id: trip.id, deletedAt: 9000 } })
    expect(await getNote(first.id)).toMatchObject({
      tagIds: [work.id],
      content: 'text A',
      updatedAt: 9000,
    })
    expect((await getNote(second.id))?.tagIds).toEqual([])
    expect(await getNote(alone.id)).toEqual(aloneBefore)
    expect((await listTags()).map((tag) => tag.name)).toEqual(['work'])
    expect((await getTag(trip.id))?.deletedAt).toBe(9000)
  })

  it('also takes it off the notes in the trash, but does not count them', async () => {
    const live = await addNote({ title: 'A' })
    const trashed = await addNote({ title: 'B' })
    const tag = await tagNamed('trip')
    await addTagToNote(live.id, tag.id)
    await addTagToNote(trashed.id, tag.id)
    await deleteNote(trashed.id)

    const result = await deleteTag(tag.id)

    expect(result?.notes).toBe(1)
    expect((await getNote(trashed.id))?.tagIds).toEqual([])
  })

  it('writes the changed notes down as changes to send', async () => {
    const note = await addNote({ title: 'A' })
    const tag = await tagNamed('trip')
    await addTagToNote(note.id, tag.id)
    await db.pending.clear()
    await deleteTag(tag.id)
    expect((await listPending()).map((change) => `${change.kind}:${change.id}`).sort()).toEqual(
      [`note:${note.id}`, `tag:${tag.id}`].sort(),
    )
  })

  it('is undefined for a tag that is not there or was already deleted', async () => {
    expect(await deleteTag('missing')).toBeUndefined()
    const tag = await tagNamed('trip')
    await deleteTag(tag.id)
    expect(await deleteTag(tag.id)).toBeUndefined()
  })

  it('works for a tag no note has', async () => {
    const tag = await tagNamed('trip')
    expect(await deleteTag(tag.id)).toMatchObject({ notes: 0 })
  })
})

describe('listTags', () => {
  it('is in alphabetical order, with no care for capital letters or accents, and has no deleted tags', async () => {
    await tagNamed('banana')
    await tagNamed('Árbol')
    await tagNamed('cherry')
    const gone = await tagNamed('apple')
    await deleteTag(gone.id)
    expect((await listTags()).map((tag) => tag.name)).toEqual(['Árbol', 'banana', 'cherry'])
  })
})

describe('the changes to send', () => {
  it('writes down the tag that was made, renamed, recolored and deleted', async () => {
    const tag = await tagNamed('trip')
    expect(await listPending()).toEqual([expect.objectContaining({ kind: 'tag', id: tag.id })])
    await db.pending.clear()
    await renameTagNamed(tag.id, 'travel')
    expect((await listPending()).map((change) => change.kind)).toEqual(['tag'])
    await db.pending.clear()
    await changeTagColor(tag.id, '#22c55e')
    expect((await listPending()).map((change) => change.kind)).toEqual(['tag'])
    await db.pending.clear()
    await deleteTag(tag.id)
    expect((await listPending()).map((change) => change.kind)).toEqual(['tag'])
  })

  it('does not write down a tag that was refused', async () => {
    await tagNamed('trip')
    await db.pending.clear()
    await createTagNamed('TRIP')
    await createTagNamed(' ')
    expect(await listPending()).toEqual([])
  })
})

describe('mergeTags', () => {
  it('gives the notes of the first tag the second one and deletes the first', async () => {
    const trip = await tagNamed('trip')
    const travel = await tagNamed('travel')
    await changeTagColor(travel.id, '#22c55e')
    const a = await addNote({ title: 'A', content: 'text A' })
    const b = await addNote({ title: 'B' })
    const other = await addNote({ title: 'C' })
    await addTagToNote(a.id, trip.id)
    await addTagToNote(b.id, trip.id)
    await addTagToNote(other.id, travel.id)
    const otherBefore = await getNote(other.id)

    const result = await mergeTags(trip.id, travel.id, 9000)
    expect(result).toMatchObject({ ok: true, notes: 2, target: { id: travel.id } })
    expect(await getNote(a.id)).toMatchObject({
      tagIds: [travel.id],
      title: 'A',
      content: 'text A',
      updatedAt: 9000,
    })
    expect((await getNote(b.id))?.tagIds).toEqual([travel.id])
    // A note that only had the second tag is not touched.
    expect(await getNote(other.id)).toEqual(otherBefore)
    expect(await getTag(trip.id)).toMatchObject({ deletedAt: 9000 })
    expect((await listTags()).map((tag) => tag.id)).toEqual([travel.id])
    // The second tag keeps its name and color.
    expect(await getTag(travel.id)).toMatchObject({ name: 'travel', color: '#22c55e' })
    expect(await countNotesWithTag(travel.id)).toBe(3)
  })

  it('keeps one copy of the tag on a note that had both, and the order of the others', async () => {
    const trip = await tagNamed('trip')
    const travel = await tagNamed('travel')
    const work = await tagNamed('work')
    const note = await addNote({ title: 'A' })
    await addTagToNote(note.id, work.id)
    await addTagToNote(note.id, trip.id)
    await addTagToNote(note.id, travel.id)
    await mergeTags(trip.id, travel.id)
    expect((await getNote(note.id))?.tagIds).toEqual([work.id, travel.id])
  })

  it('also changes the notes in the trash, without counting them', async () => {
    const trip = await tagNamed('trip')
    const travel = await tagNamed('travel')
    const live = await addNote({ title: 'Live' })
    const gone = await addNote({ title: 'Gone' })
    await addTagToNote(live.id, trip.id)
    await addTagToNote(gone.id, trip.id)
    await deleteNote(gone.id)
    const result = await mergeTags(trip.id, travel.id)
    expect(result).toMatchObject({ ok: true, notes: 1 })
    expect((await getNote(gone.id))?.tagIds).toEqual([travel.id])
  })

  it('refuses to merge a tag into itself or with a tag that is not there', async () => {
    const trip = await tagNamed('trip')
    const gone = await tagNamed('gone')
    await deleteTag(gone.id)
    await db.pending.clear()
    expect(await mergeTags(trip.id, trip.id)).toEqual({ ok: false, reason: 'same' })
    expect(await mergeTags(trip.id, gone.id)).toEqual({ ok: false, reason: 'not-found' })
    expect(await mergeTags(gone.id, trip.id)).toEqual({ ok: false, reason: 'not-found' })
    expect(await mergeTags(trip.id, 'nope')).toEqual({ ok: false, reason: 'not-found' })
    expect(await getTag(trip.id)).toMatchObject({ deletedAt: null })
    expect(await listPending()).toEqual([])
  })

  it('writes down what changed so it is synced', async () => {
    const trip = await tagNamed('trip')
    const travel = await tagNamed('travel')
    const note = await addNote({ title: 'A' })
    await addTagToNote(note.id, trip.id)
    await db.pending.clear()
    await mergeTags(trip.id, travel.id)
    const pending = (await listPending()).map((change) => `${change.kind}:${change.id}`).sort()
    expect(pending).toEqual([`note:${note.id}`, `tag:${trip.id}`].sort())
  })
})
