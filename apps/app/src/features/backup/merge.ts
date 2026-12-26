import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import type { BackupAttachment, BackupData, BackupImage } from './types'

// How a backup is put together with what is already on the device. The rule is one: importing
// never deletes or hides anything. A thing that is not here is added; a thing that is in both
// places is replaced only when the backup has the newer one, and a live note is never sent to the
// trash by a backup. Everything else stays as it is.

export type MergeCounts = {
  // Not on the device before.
  added: number
  // On the device, and the backup had a newer version.
  updated: number
  // On the device, and the version of the device stays.
  unchanged: number
  // Left out because it cannot be put anywhere (a picture of a note that is not there).
  skipped: number
}

export type ImportSummary = {
  notes: MergeCounts
  folders: MergeCounts
  tags: MergeCounts
  images: MergeCounts
  pins: MergeCounts
  noteSubjects: MergeCounts
  schedules: MergeCounts
  subjects: MergeCounts
}

// What the device has that matters to the merge.
export type LocalState = {
  // The notes of the backup that are also here.
  notes: ReadonlyMap<string, Note>
  // Every note id on the device.
  noteIds: ReadonlySet<string>
  // Notes deleted for good, which are not brought back.
  purgedNoteIds: ReadonlySet<string>
  folders: ReadonlyMap<string, Folder>
  tags: ReadonlyMap<string, Tag>
  // The pictures of the backup that are also here (without their files).
  images: ReadonlyMap<string, { updatedAt: number; deletedAt: number | null }>
  attachments: ReadonlyMap<string, { updatedAt: number; deletedAt: number | null }>
  // The pins of the backup that are also here.
  pins: ReadonlyMap<string, Pin>
  // The subjects of notes of the backup that are also here.
  noteSubjects: ReadonlyMap<string, NoteSubject>
  // The schedules of the backup that are also here.
  schedules: ReadonlyMap<string, Schedule>
  // Every schedule id on the device.
  scheduleIds: ReadonlySet<string>
  // The subjects of the backup that are also here.
  subjects: ReadonlyMap<string, ScheduleSubject>
}

export type MergePlan = {
  notes: Note[]
  folders: Folder[]
  tags: Tag[]
  images: BackupImage[]
  attachments: BackupAttachment[]
  pins: Pin[]
  noteSubjects: NoteSubject[]
  schedules: Schedule[]
  scheduleSubjects: ScheduleSubject[]
  summary: ImportSummary
}

type Versioned = { updatedAt: number; deletedAt: number | null }

function wins(local: Versioned | undefined, incoming: Versioned): 'add' | 'replace' | 'keep' {
  if (local === undefined) return 'add'
  // A backup never takes something out of sight: what is live here stays live.
  if (local.deletedAt === null && incoming.deletedAt !== null) return 'keep'
  return incoming.updatedAt > local.updatedAt ? 'replace' : 'keep'
}

const none = (): MergeCounts => ({ added: 0, updated: 0, unchanged: 0, skipped: 0 })

function count(counts: MergeCounts, result: 'add' | 'replace' | 'keep') {
  if (result === 'add') counts.added += 1
  else if (result === 'replace') counts.updated += 1
  else counts.unchanged += 1
}

// The parent a folder will really have: none when it points at nothing, or when following the
// parents leads back to the folder itself (two devices can have moved folders into each other).
function safeParent(folder: Folder, folders: ReadonlyMap<string, Folder>): string | null {
  if (folder.parentId === null) return null
  const seen = new Set<string>([folder.id])
  let current: string | null = folder.parentId
  while (current !== null) {
    if (seen.has(current)) return null
    const next: Folder | undefined = folders.get(current)
    if (next === undefined) return null
    seen.add(current)
    current = next.parentId
  }
  return folder.parentId
}

export function planMerge(local: LocalState, incoming: BackupData): MergePlan {
  const summary: ImportSummary = {
    notes: none(),
    folders: none(),
    tags: none(),
    images: none(),
    pins: none(),
    noteSubjects: none(),
    schedules: none(),
    subjects: none(),
  }

  const tags: Tag[] = []
  const knownTags = new Map(local.tags)
  for (const tag of incoming.tags) {
    const result = wins(local.tags.get(tag.id), tag)
    count(summary.tags, result)
    if (result !== 'keep') {
      tags.push(tag)
      knownTags.set(tag.id, tag)
    }
  }
  // A tag of the backup that lost to the one of the device is still a tag that exists.
  for (const tag of incoming.tags) if (!knownTags.has(tag.id)) knownTags.set(tag.id, tag)

  const folders: Folder[] = []
  const knownFolders = new Map(local.folders)
  for (const folder of incoming.folders) {
    const result = wins(local.folders.get(folder.id), folder)
    count(summary.folders, result)
    if (result !== 'keep') {
      folders.push(folder)
      knownFolders.set(folder.id, folder)
    }
  }
  // The parents are fixed once every folder is known, so the order they come in does not matter.
  const fixedFolders = folders.map((folder) => {
    const parentId = safeParent(folder, knownFolders)
    const fixed = parentId === folder.parentId ? folder : { ...folder, parentId }
    knownFolders.set(fixed.id, fixed)
    return fixed
  })

  const notes: Note[] = []
  const knownNoteIds = new Set(local.noteIds)
  for (const note of incoming.notes) {
    if (local.purgedNoteIds.has(note.id)) {
      summary.notes.skipped += 1
      continue
    }
    knownNoteIds.add(note.id)
    const result = wins(local.notes.get(note.id), note)
    count(summary.notes, result)
    if (result === 'keep') continue
    notes.push({
      ...note,
      // A folder or a tag that is nowhere is left out: the note is kept, and it shows in "All
      // notes", rather than hanging from something that does not exist.
      folderId: note.folderId !== null && knownFolders.has(note.folderId) ? note.folderId : null,
      tagIds: note.tagIds.filter((tagId) => knownTags.has(tagId)),
    })
  }

  const images: BackupImage[] = []
  for (const image of incoming.images) {
    if (!knownNoteIds.has(image.noteId) || local.purgedNoteIds.has(image.noteId)) {
      summary.images.skipped += 1
      continue
    }
    const result = wins(local.images.get(image.id), image)
    count(summary.images, result)
    if (result !== 'keep') images.push(image)
  }

  // An attached file follows its note, like a picture.
  const attachments = incoming.attachments.filter(
    (file) =>
      knownNoteIds.has(file.noteId) &&
      !local.purgedNoteIds.has(file.noteId) &&
      wins(local.attachments.get(file.id), file) !== 'keep',
  )

  // A pin follows its note: it is left out when the note is not here nor in the backup, or was
  // deleted for good. The same rule as the rest: only a newer pin replaces one of the device, and
  // a pin that is on is never taken off by a backup.
  const pins: Pin[] = []
  for (const pin of incoming.pins) {
    if (!knownNoteIds.has(pin.noteId) || local.purgedNoteIds.has(pin.noteId)) {
      summary.pins.skipped += 1
      continue
    }
    const result = wins(local.pins.get(pin.noteId), pin)
    count(summary.pins, result)
    if (result !== 'keep') pins.push(pin)
  }

  // The subject of a note follows its note, like a pin.
  const noteSubjects: NoteSubject[] = []
  for (const link of incoming.noteSubjects) {
    if (!knownNoteIds.has(link.noteId) || local.purgedNoteIds.has(link.noteId)) {
      summary.noteSubjects.skipped += 1
      continue
    }
    const result = wins(local.noteSubjects.get(link.noteId), link)
    count(summary.noteSubjects, result)
    if (result !== 'keep') noteSubjects.push(link)
  }

  // The schedules follow the same rule: a live one is never hidden by a backup.
  const schedules: Schedule[] = []
  const knownScheduleIds = new Set(local.scheduleIds)
  for (const schedule of incoming.schedules) {
    knownScheduleIds.add(schedule.id)
    const result = wins(local.schedules.get(schedule.id), schedule)
    count(summary.schedules, result)
    if (result !== 'keep') schedules.push(schedule)
  }

  // A subject hangs from its schedule: it is left out when the schedule is nowhere. It is kept
  // even if it clashes with another one, because a backup never deletes or drops anything.
  const scheduleSubjects: ScheduleSubject[] = []
  for (const subject of incoming.scheduleSubjects) {
    if (!knownScheduleIds.has(subject.scheduleId)) {
      summary.subjects.skipped += 1
      continue
    }
    const result = wins(local.subjects.get(subject.id), subject)
    count(summary.subjects, result)
    if (result !== 'keep') scheduleSubjects.push(subject)
  }

  return {
    notes,
    folders: fixedFolders,
    tags,
    images,
    attachments,
    pins,
    noteSubjects,
    schedules,
    scheduleSubjects,
    summary,
  }
}
