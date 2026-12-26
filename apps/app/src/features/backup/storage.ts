import type { Folder } from '../folders/types'
import { db } from '../notes/db'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import { recordChange } from '../sync/pending'
import type { LocalState, MergePlan } from './merge'
import type { BackupAttachment, BackupData, BackupImage } from './types'

export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer())
  // Where a Blob cannot read itself (some test environments), a reader can.
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

// Everything on the device, deleted things included, except what hangs from the folders in
// `hiddenFolderIds` (the locked ones): their notes and pictures stay out.
export async function readBackupData(
  hiddenFolderIds: ReadonlySet<string>,
): Promise<{ data: BackupData; leftOut: { folders: number; notes: number } }> {
  const [allNotes, allFolders, tags, schedules, scheduleSubjects] = await Promise.all([
    db.notes.toArray(),
    db.folders.toArray(),
    db.tags.toArray(),
    db.schedules.toArray(),
    db.scheduleSubjects.toArray(),
  ])
  const notes = allNotes.filter(
    (note) => note.folderId === null || !hiddenFolderIds.has(note.folderId),
  )
  const folders = allFolders.filter((folder) => !hiddenFolderIds.has(folder.id))

  // The pictures of those notes, one at a time, so the files are not all in memory twice.
  const pictureIds = await db.images
    .where('noteId')
    .anyOf(notes.map((note) => note.id))
    .primaryKeys()
  const images: BackupImage[] = []
  for (const pictureId of pictureIds) {
    const stored = await db.images.get(pictureId)
    if (stored === undefined) continue
    const { blob, ...meta } = stored
    images.push({ ...meta, bytes: await blobBytes(blob) })
  }

  const attachments: BackupAttachment[] = []
  const fileIds = await db.attachments
    .where('noteId')
    .anyOf(notes.map((note) => note.id))
    .primaryKeys()
  for (const fileId of fileIds) {
    const stored = await db.attachments.get(fileId)
    if (stored === undefined) continue
    const { blob, ...meta } = stored
    attachments.push({ ...meta, bytes: await blobBytes(blob) })
  }

  // The pins of those notes, also the ones that were taken off.
  const pins = (await db.pins.bulkGet(notes.map((note) => note.id))).filter(
    (pin): pin is Pin => pin !== undefined,
  )

  const noteSubjects = (await db.noteSubjects.bulkGet(notes.map((note) => note.id))).filter(
    (link): link is NoteSubject => link !== undefined,
  )

  return {
    data: {
      notes,
      folders,
      tags,
      images,
      attachments,
      pins,
      noteSubjects,
      schedules,
      scheduleSubjects,
    },
    leftOut: {
      folders: allFolders.length - folders.length,
      notes: allNotes.length - notes.length,
    },
  }
}

// Every folder, deleted ones included: a locked folder hides what hangs from it even in the trash.
export async function readAllFolders(): Promise<Folder[]> {
  return db.folders.toArray()
}

// What the device has that the merge needs to know, for the things of this backup.
export async function readLocalState(incoming: BackupData): Promise<LocalState> {
  const noteIds = incoming.notes.map((note) => note.id)
  const imageIds = incoming.images.map((image) => image.id)
  const [
    notes,
    allNoteIds,
    purged,
    folders,
    tags,
    images,
    pins,
    schedules,
    allScheduleIds,
    subjects,
    links,
  ] = await Promise.all([
    db.notes.bulkGet(noteIds),
    db.notes.toCollection().primaryKeys(),
    db.purges.toCollection().primaryKeys(),
    db.folders.toArray(),
    db.tags.toArray(),
    db.images.bulkGet(imageIds),
    db.pins.bulkGet(incoming.pins.map((pin) => pin.noteId)),
    db.schedules.bulkGet(incoming.schedules.map((schedule) => schedule.id)),
    db.schedules.toCollection().primaryKeys(),
    db.scheduleSubjects.bulkGet(incoming.scheduleSubjects.map((subject) => subject.id)),
    db.noteSubjects.bulkGet(incoming.noteSubjects.map((link) => link.noteId)),
  ])
  const attached = await db.attachments.bulkGet(incoming.attachments.map((file) => file.id))
  return {
    attachments: new Map(
      attached.flatMap((file) =>
        file ? [[file.id, { updatedAt: file.updatedAt, deletedAt: file.deletedAt }]] : [],
      ),
    ),
    schedules: new Map(
      schedules.flatMap((schedule): [string, Schedule][] =>
        schedule ? [[schedule.id, schedule]] : [],
      ),
    ),
    scheduleIds: new Set(allScheduleIds),
    subjects: new Map(
      subjects.flatMap((subject): [string, ScheduleSubject][] =>
        subject ? [[subject.id, subject]] : [],
      ),
    ),
    noteSubjects: new Map(
      links.flatMap((link): [string, NoteSubject][] => (link ? [[link.noteId, link]] : [])),
    ),
    pins: new Map(pins.flatMap((pin): [string, Pin][] => (pin ? [[pin.noteId, pin]] : []))),
    notes: new Map(notes.flatMap((note): [string, Note][] => (note ? [[note.id, note]] : []))),
    noteIds: new Set(allNoteIds),
    purgedNoteIds: new Set(purged),
    folders: new Map(folders.map((folder) => [folder.id, folder])),
    tags: new Map(tags.map((tag) => [tag.id, tag])),
    images: new Map(
      images.flatMap((image): [string, { updatedAt: number; deletedAt: number | null }][] =>
        image ? [[image.id, { updatedAt: image.updatedAt, deletedAt: image.deletedAt }]] : [],
      ),
    ),
  }
}

// Writes the whole plan or none of it, and writes it on the list of changes to send, so what was
// imported reaches the account like anything else the user did.
// How a picture file is made from its bytes. It can be given so a test can use a Blob that its
// simulated database keeps whole.
export type MakeBlob = (bytes: Uint8Array, mimeType: string) => Blob

const defaultMakeBlob: MakeBlob = (bytes, mimeType) =>
  new Blob([bytes as BlobPart], { type: mimeType })

export async function writeMerge(
  plan: MergePlan,
  now: number,
  makeBlob: MakeBlob = defaultMakeBlob,
): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.notes,
      db.folders,
      db.tags,
      db.images,
      db.attachments,
      db.pins,
      db.noteSubjects,
      db.schedules,
      db.scheduleSubjects,
      db.pending,
    ],
    async () => {
      for (const tag of plan.tags) {
        await db.tags.put(tag)
        await recordChange('tag', tag.id, now)
      }
      for (const folder of plan.folders) {
        await db.folders.put(folder)
        await recordChange('folder', folder.id, now)
      }
      for (const note of plan.notes) {
        await db.notes.put(note)
        await recordChange('note', note.id, now)
      }
      for (const pin of plan.pins) {
        await db.pins.put(pin)
        await recordChange('pin', pin.noteId, now)
      }
      for (const link of plan.noteSubjects) {
        await db.noteSubjects.put(link)
        await recordChange('noteSubject', link.noteId, now)
      }
      for (const schedule of plan.schedules) {
        await db.schedules.put(schedule)
        await recordChange('schedule', schedule.id, now)
      }
      for (const subject of plan.scheduleSubjects) {
        await db.scheduleSubjects.put(subject)
        await recordChange('scheduleSubject', subject.id, now)
      }
      for (const { bytes, ...meta } of plan.images) {
        await db.images.put({ ...meta, blob: makeBlob(bytes, meta.mimeType) })
        await recordChange('image', meta.id, now)
      }
      for (const { bytes, ...meta } of plan.attachments) {
        await db.attachments.put({ ...meta, blob: makeBlob(bytes, meta.mimeType) })
        await recordChange('attachment', meta.id, now)
      }
    },
  )
}
