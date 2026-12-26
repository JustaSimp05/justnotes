import { dropNoteAttachments } from '../attachments/operations'
import { db } from '../notes/db'
import type { Folder } from '../folders/types'
import { dropNoteVersions, trimNoteVersions } from '../history/operations'
import type { NoteSubject } from '../noteSubjects/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import type { Note } from '../notes/types'
import { listAllNoteImages } from '../images/storage'
import {
  FOLDERS_CURSOR_KEY,
  IMAGES_CURSOR_KEY,
  NOTES_CURSOR_KEY,
  NOTE_SUBJECTS_CURSOR_KEY,
  NOTE_VERSIONS_CURSOR_KEY,
  ATTACHMENTS_CURSOR_KEY,
  PINS_CURSOR_KEY,
  PURGES_CURSOR_KEY,
  SCHEDULES_CURSOR_KEY,
  SUBJECTS_CURSOR_KEY,
  TAGS_CURSOR_KEY,
} from './link'
import { recordFolderConflict, recordNoteConflict } from './conflicts'
import { RemoteError } from './remote'
import type { PullTable, RemoteStore } from './remote'
import type {
  RemoteFolder,
  RemoteImage,
  RemoteNote,
  RemoteNoteSubject,
  RemoteNoteVersion,
  RemotePin,
  RemoteSchedule,
  RemoteScheduleSubject,
  RemoteTag,
} from './rows'
import type { ChangeKind } from './types'

// How many rows are asked for at a time.
export const PULL_PAGE_SIZE = 200
// The server numbers changes when they are written, but a change can become visible a moment after
// a later one. So each round asks again for a little before where it got to. Asking again is
// harmless: a change that is already known is recognised by its revision and skipped.
export const PULL_OVERLAP = 1000

export type PullStop = 'offline' | 'auth' | 'error'

// The parts of the account that can be asked for apart from the rest.
export type PullGroup =
  | 'tags'
  | 'folders'
  | 'notes'
  | 'pins'
  | 'noteSubjects'
  | 'noteVersions'
  | 'attachments'
  | 'schedules'
  | 'purges'
  | 'images'

// The part of the account that a table of the server belongs to, or null for a table this app does
// not know (then everything is asked for, to be safe).
export function pullGroupOfTable(table: string): PullGroup | null {
  switch (table) {
    case 'tags':
      return 'tags'
    case 'folders':
      return 'folders'
    case 'notes':
      return 'notes'
    case 'pins':
      return 'pins'
    case 'note_subjects':
      return 'noteSubjects'
    case 'note_versions':
      return 'noteVersions'
    case 'attachments':
      return 'attachments'
    case 'schedules':
    case 'schedule_subjects':
      return 'schedules'
    case 'purged_notes':
      return 'purges'
    case 'images':
      return 'images'
    default:
      return null
  }
}

export type PullSummary = {
  // Notes and folders written on this device because they are new or changed on the server.
  applied: number
  // Things that changed here and on the server: this device keeps its own and holds it back.
  conflicts: number
  stopped: PullStop | null
}

function stopFor(error: unknown): PullStop {
  if (error instanceof RemoteError) return error.kind === 'server' ? 'error' : error.kind
  return 'error'
}

// The same tags, in whatever order.
function sameIds(a: readonly string[], b: readonly string[]): boolean {
  const second = [...b].sort()
  return a.length === b.length && [...a].sort().every((id, i) => id === second[i])
}

function sameNote(a: Note, b: Note): boolean {
  return (
    a.title === b.title &&
    a.content === b.content &&
    a.folderId === b.folderId &&
    sameIds(a.tagIds, b.tagIds) &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.deletedAt === b.deletedAt
  )
}

function sameTag(a: Tag, b: Tag): boolean {
  return (
    a.name === b.name &&
    (a.color ?? null) === (b.color ?? null) &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.deletedAt === b.deletedAt
  )
}

function samePin(a: Pin, b: Pin): boolean {
  return a.rank === b.rank && a.updatedAt === b.updatedAt && a.deletedAt === b.deletedAt
}

function sameNoteSubject(a: NoteSubject, b: NoteSubject): boolean {
  return a.subjectId === b.subjectId && a.updatedAt === b.updatedAt && a.deletedAt === b.deletedAt
}

function sameSchedule(a: Schedule, b: Schedule): boolean {
  return (
    a.name === b.name &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.deletedAt === b.deletedAt
  )
}

function sameSubject(a: ScheduleSubject, b: ScheduleSubject): boolean {
  return (
    a.scheduleId === b.scheduleId &&
    a.name === b.name &&
    a.days.length === b.days.length &&
    a.days.every((day, index) => day === b.days[index]) &&
    a.kind === b.kind &&
    a.modality === b.modality &&
    a.startMinutes === b.startMinutes &&
    a.endMinutes === b.endMinutes &&
    a.room === b.room &&
    a.teacher === b.teacher &&
    a.color === b.color &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.deletedAt === b.deletedAt
  )
}

function sameFolder(a: Folder, b: Folder): boolean {
  return (
    a.name === b.name &&
    a.parentId === b.parentId &&
    (a.color ?? null) === (b.color ?? null) &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.deletedAt === b.deletedAt
  )
}

type Outcome = 'applied' | 'conflict' | 'skipped'

// What to do with one thing that came from the server. It runs inside a transaction. Nothing it
// does is written down as a change to send, because the server already has it.
async function applyOne<T extends Note | Folder>(
  kind: ChangeKind,
  remote: RemoteNote | RemoteFolder,
  incoming: T,
  read: (id: string) => Promise<T | undefined>,
  write: (item: T) => Promise<unknown>,
  same: (a: T, b: T) => boolean,
): Promise<Outcome> {
  const meta = remote.meta
  const known = await db.serverRevisions.get([kind, incoming.id])
  // Already seen: it is what this device sent, or an old repeat.
  if (known && meta.revision <= known.revision) return 'skipped'

  const local = await read(incoming.id)
  const waiting = await db.pending.get([kind, incoming.id])
  const remember = () => db.serverRevisions.put({ kind, id: incoming.id, revision: meta.revision })

  if (!local || !waiting) {
    // Nothing of this device is waiting to be sent, so the version of the server is the newest.
    await write(incoming)
    await remember()
    return 'applied'
  }
  if (same(local, incoming)) {
    // Both have the same content: there is nothing to send any more.
    await remember()
    await db.pending.delete([kind, incoming.id])
    await db.conflicts.delete([kind, incoming.id])
    return 'skipped'
  }
  // This device has unsent changes and the server has others. Neither is overwritten: this
  // device keeps its own, and the change is held until the conflict is solved.
  // The version of the server is kept, replacing an older copy of it if there was one.
  if ('note' in remote) await recordNoteConflict(remote)
  else await recordFolderConflict(remote)
  return 'conflict'
}

// How many rows are asked for in full at once when only some of them are missing.
const MISSING_CHUNK = 50

async function pullTable<
  T extends
    | RemoteNote
    | RemoteFolder
    | RemoteTag
    | RemotePin
    | RemoteNoteSubject
    | RemoteNoteVersion
    | RemoteSchedule
    | RemoteScheduleSubject,
>(
  remote: RemoteStore,
  table: PullTable,
  kind: ChangeKind,
  cursorKey: string,
  fetchPage: (afterSeq: number, limit: number, ids?: readonly string[]) => Promise<T[]>,
  apply: (row: T) => Promise<Outcome>,
  summary: PullSummary,
): Promise<void> {
  const saved = await db.syncState.get(cursorKey)
  let cursor = Number(saved?.value ?? 0)

  // A page is applied whole or not at all, together with the place where it ended.
  async function applyPage(page: T[]): Promise<number> {
    const last = Math.max(...page.map((row) => row.meta.changeSeq))
    await db.transaction(
      'rw',
      [
        db.notes,
        db.folders,
        db.tags,
        db.pins,
        db.noteSubjects,
        db.noteVersions,
        db.schedules,
        db.scheduleSubjects,
        db.pending,
        db.serverRevisions,
        db.syncState,
        db.conflicts,
      ],
      async () => {
        for (const row of page) {
          const outcome = await apply(row)
          if (outcome === 'applied') summary.applied += 1
          if (outcome === 'conflict') summary.conflicts += 1
        }
        cursor = Math.max(cursor, last)
        await db.syncState.put({ key: cursorKey, value: String(cursor) })
      },
    )
    return last
  }

  // A little before the place where it got to, a change may have become visible after a later
  // one. Those rows are asked for by their id and version only, and in full just the ones this
  // device does not have yet (or has an older version of), so looking back costs a few bytes.
  if (cursor > 0) {
    const index = await remote.pullIndex(table, Math.max(0, cursor - PULL_OVERLAP), cursor)
    const missing: string[] = []
    for (const entry of index) {
      const known = await db.serverRevisions.get([kind, entry.id])
      if (!known || entry.revision > known.revision) missing.push(entry.id)
    }
    for (let start = 0; start < missing.length; start += MISSING_CHUNK) {
      const ids = missing.slice(start, start + MISSING_CHUNK)
      const page = await fetchPage(0, ids.length, ids)
      if (page.length > 0) await applyPage(page)
    }
  }

  // What is after the place where it got to.
  let after = cursor
  for (;;) {
    const page = await fetchPage(after, PULL_PAGE_SIZE)
    if (page.length === 0) return
    after = await applyPage(page)
    if (page.length < PULL_PAGE_SIZE) return
  }
}

// The files of the new pictures of a page, downloaded before anything is written: a transaction
// of the database cannot wait for the network. A picture is only written together with its file,
// so there is never a picture without it. A file that does not have the size the server says it
// has (it came incomplete) is not used.
async function downloadNewImages(
  remote: RemoteStore,
  page: RemoteImage[],
): Promise<Map<string, Blob>> {
  const files = new Map<string, Blob>()
  for (const row of page) {
    const known = await db.serverRevisions.get(['image', row.image.id])
    if (known && row.meta.revision <= known.revision) continue
    if (await db.images.get(row.image.id)) continue
    const file = await remote.downloadImage(row.image.id)
    if (file.size !== row.size) {
      throw new RemoteError('server', 'The file of a picture came incomplete')
    }
    files.set(row.image.id, file)
  }
  return files
}

// What to do with one picture that came from the server. A picture never changes, so there are no
// conflicts: only "deleted or not" can differ, and the most recent change wins. If this device has
// a change that was not sent yet, it is left alone and goes up later, where the same rule decides.
async function applyImage(row: RemoteImage, files: Map<string, Blob>): Promise<Outcome> {
  const id = row.image.id
  const known = await db.serverRevisions.get(['image', id])
  if (known && row.meta.revision <= known.revision) return 'skipped'
  const local = await db.images.get(id)
  const remember = () => db.serverRevisions.put({ kind: 'image', id, revision: row.meta.revision })
  if (!local) {
    const blob = files.get(id)
    // Without its file it is not written, and it is not marked as seen, so it is tried again.
    if (!blob) return 'skipped'
    await db.images.put({ ...row.image, blob })
    await remember()
    return 'applied'
  }
  const waiting = await db.pending.get(['image', id])
  let outcome: Outcome = 'skipped'
  if (!waiting && row.image.updatedAt > local.updatedAt) {
    await db.images.update(id, {
      deletedAt: row.image.deletedAt,
      updatedAt: row.image.updatedAt,
    })
    outcome = 'applied'
  }
  await remember()
  return outcome
}

async function pullImageTable(remote: RemoteStore, summary: PullSummary): Promise<void> {
  const saved = await db.syncState.get(IMAGES_CURSOR_KEY)
  let cursor = Number(saved?.value ?? 0)
  let after = Math.max(0, cursor - PULL_OVERLAP)
  for (;;) {
    const page = await remote.pullImages(after, PULL_PAGE_SIZE)
    if (page.length === 0) return
    const files = await downloadNewImages(remote, page)
    const last = Math.max(...page.map((row) => row.meta.changeSeq))
    await db.transaction(
      'rw',
      [db.images, db.pending, db.serverRevisions, db.syncState],
      async () => {
        for (const row of page) {
          if ((await applyImage(row, files)) === 'applied') summary.applied += 1
        }
        cursor = Math.max(cursor, last)
        await db.syncState.put({ key: IMAGES_CURSOR_KEY, value: String(cursor) })
      },
    )
    after = last
    if (page.length < PULL_PAGE_SIZE) return
  }
}

// The attached files of other devices. Each file comes down before its data is written, so there
// is never one without its content. Like with pictures, only "removed or not" can differ.
async function pullAttachmentTable(remote: RemoteStore, summary: PullSummary): Promise<void> {
  const saved = await db.syncState.get(ATTACHMENTS_CURSOR_KEY)
  let cursor = Number(saved?.value ?? 0)
  let after = Math.max(0, cursor - PULL_OVERLAP)
  for (;;) {
    const page = await remote.pullAttachments(after, PULL_PAGE_SIZE)
    if (page.length === 0) return
    for (const { attachment, meta } of page) {
      const { id, updatedAt, deletedAt } = attachment
      const known = await db.serverRevisions.get(['attachment', id])
      if (known && meta.revision <= known.revision) continue
      let blob: Blob | null = null
      if (!(await db.attachments.get(id))) {
        blob = await remote.downloadAttachment(id)
        if (blob.size !== attachment.size) {
          throw new RemoteError('server', 'An attached file came incomplete')
        }
      }
      await db.transaction('rw', db.attachments, db.pending, db.serverRevisions, async () => {
        const local = await db.attachments.get(id)
        if (!local) {
          if (!blob) return
          await db.attachments.put({ ...attachment, blob })
          summary.applied += 1
        } else if (!(await db.pending.get(['attachment', id])) && updatedAt > local.updatedAt) {
          await db.attachments.update(id, { updatedAt, deletedAt })
          summary.applied += 1
        }
        await db.serverRevisions.put({ kind: 'attachment', id, revision: meta.revision })
      })
    }
    const last = Math.max(...page.map((row) => row.meta.changeSeq))
    cursor = Math.max(cursor, last)
    await db.syncState.put({ key: ATTACHMENTS_CURSOR_KEY, value: String(cursor) })
    after = last
    if (page.length < PULL_PAGE_SIZE) return
  }
}

// A server that has no attached files yet does not stop the rest.
async function pullAttachments(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullAttachmentTable(remote, summary)
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// Drops a note that was deleted for good on another device. Only a note that is in the trash here
// and has nothing waiting to be sent is dropped: a note that is alive here, or that was changed
// here and not sent yet, is the work of the user and is never deleted on its own.
async function applyPurge(id: string): Promise<boolean> {
  const note = await db.notes.get(id)
  if (!note || note.deletedAt === null) return false
  if (await db.pending.get(['note', id])) return false
  for (const image of await listAllNoteImages(id)) {
    await db.images.delete(image.id)
    await db.pending.delete(['image', image.id])
  }
  await dropNoteVersions(id)
  await dropNoteAttachments(id)
  await db.notes.delete(id)
  await db.conflicts.delete(['note', id])
  return true
}

async function pullPurgeTable(remote: RemoteStore, summary: PullSummary): Promise<void> {
  const saved = await db.syncState.get(PURGES_CURSOR_KEY)
  let cursor = Number(saved?.value ?? 0)
  let after = Math.max(0, cursor - PULL_OVERLAP)
  for (;;) {
    const page = await remote.pullPurges(after, PULL_PAGE_SIZE)
    if (page.length === 0) return
    const last = Math.max(...page.map((row) => row.changeSeq))
    await db.transaction(
      'rw',
      [
        db.notes,
        db.images,
        db.noteVersions,
        db.attachments,
        db.pending,
        db.conflicts,
        db.syncState,
      ],
      async () => {
        for (const row of page) {
          if (await applyPurge(row.id)) summary.applied += 1
        }
        cursor = Math.max(cursor, last)
        await db.syncState.put({ key: PURGES_CURSOR_KEY, value: String(cursor) })
      },
    )
    after = last
    if (page.length < PULL_PAGE_SIZE) return
  }
}

// A tag that came from the server. The most recent change wins, so there is nothing to keep apart:
// a tag of this device that is waiting to be sent and is more recent stays as it is.
async function applyTag(row: RemoteTag): Promise<Outcome> {
  const id = row.tag.id
  const known = await db.serverRevisions.get(['tag', id])
  if (known && row.meta.revision <= known.revision) return 'skipped'
  await db.serverRevisions.put({ kind: 'tag', id, revision: row.meta.revision })
  const local = await db.tags.get(id)
  if (local && sameTag(local, row.tag)) {
    await db.pending.delete(['tag', id])
    return 'skipped'
  }
  if (local && (await db.pending.get(['tag', id])) && local.updatedAt >= row.tag.updatedAt) {
    return 'skipped'
  }
  await db.tags.put(row.tag)
  await db.pending.delete(['tag', id])
  return 'applied'
}

// The tags come first, so the notes that have them find them. A server that was not updated yet
// (it has no tags) refuses the request: that is not an error of the round.
async function pullTags(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullTable(
      remote,
      'tags',
      'tag',
      TAGS_CURSOR_KEY,
      (after, limit, ids) => remote.pullTags(after, limit, ids),
      (row) => applyTag(row),
      summary,
    )
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// A pin that came from the server. The most recent change wins, as for tags: a pin of this device
// that is waiting to be sent and is more recent stays as it is.
async function applyPin(row: RemotePin): Promise<Outcome> {
  const id = row.pin.noteId
  const known = await db.serverRevisions.get(['pin', id])
  if (known && row.meta.revision <= known.revision) return 'skipped'
  await db.serverRevisions.put({ kind: 'pin', id, revision: row.meta.revision })
  const local = await db.pins.get(id)
  if (local && samePin(local, row.pin)) {
    await db.pending.delete(['pin', id])
    return 'skipped'
  }
  if (local && (await db.pending.get(['pin', id])) && local.updatedAt >= row.pin.updatedAt) {
    return 'skipped'
  }
  await db.pins.put(row.pin)
  await db.pending.delete(['pin', id])
  return 'applied'
}

// The pins come after the notes. A server that was not updated yet (it has no pins) refuses the
// request: that is not an error of the round.
async function pullPins(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullTable(
      remote,
      'pins',
      'pin',
      PINS_CURSOR_KEY,
      (after, limit, ids) => remote.pullPins(after, limit, ids),
      (row) => applyPin(row),
      summary,
    )
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// The subject of a note that came from the server. The most recent change wins, as for pins.
async function applyNoteSubject(row: RemoteNoteSubject): Promise<Outcome> {
  const id = row.link.noteId
  const known = await db.serverRevisions.get(['noteSubject', id])
  if (known && row.meta.revision <= known.revision) return 'skipped'
  await db.serverRevisions.put({ kind: 'noteSubject', id, revision: row.meta.revision })
  const local = await db.noteSubjects.get(id)
  if (local && sameNoteSubject(local, row.link)) {
    await db.pending.delete(['noteSubject', id])
    return 'skipped'
  }
  const waiting = await db.pending.get(['noteSubject', id])
  if (local && waiting && local.updatedAt >= row.link.updatedAt) return 'skipped'
  await db.noteSubjects.put(row.link)
  await db.pending.delete(['noteSubject', id])
  return 'applied'
}

// A server without their table refuses the request: that is not an error of the round.
async function pullNoteSubjects(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullTable(
      remote,
      'note_subjects',
      'noteSubject',
      NOTE_SUBJECTS_CURSOR_KEY,
      (after, limit, ids) => remote.pullNoteSubjects(after, limit, ids),
      (row) => applyNoteSubject(row),
      summary,
    )
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// A version that came from the server. It never changes, so one that is here stays as it is.
async function applyNoteVersion({ version, meta }: RemoteNoteVersion): Promise<Outcome> {
  await db.serverRevisions.put({ kind: 'noteVersion', id: version.id, revision: meta.revision })
  if (await db.noteVersions.get(version.id)) return 'skipped'
  await db.noteVersions.put(version)
  await trimNoteVersions(version.noteId)
  return 'applied'
}

async function pullNoteVersions(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullTable(
      remote,
      'note_versions',
      'noteVersion',
      NOTE_VERSIONS_CURSOR_KEY,
      (after, limit, ids) => remote.pullNoteVersions(after, limit, ids),
      (row) => applyNoteVersion(row),
      summary,
    )
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// A schedule or a subject that came from the server. The most recent change wins, as for tags: one
// of this device that is waiting to be sent and is more recent stays as it is.
async function applyScheduleRow<T extends { id: string; updatedAt: number }>(
  kind: 'schedule' | 'scheduleSubject',
  incoming: T,
  revision: number,
  read: (id: string) => Promise<T | undefined>,
  write: (item: T) => Promise<unknown>,
  same: (a: T, b: T) => boolean,
): Promise<Outcome> {
  const id = incoming.id
  const known = await db.serverRevisions.get([kind, id])
  if (known && revision <= known.revision) return 'skipped'
  await db.serverRevisions.put({ kind, id, revision })
  const local = await read(id)
  if (local && same(local, incoming)) {
    await db.pending.delete([kind, id])
    return 'skipped'
  }
  if (local && (await db.pending.get([kind, id])) && local.updatedAt >= incoming.updatedAt) {
    return 'skipped'
  }
  await write(incoming)
  await db.pending.delete([kind, id])
  return 'applied'
}

// The schedules come before their subjects. A server that was not updated yet (it has neither)
// refuses the request: that is not an error of the round.
async function pullSchedules(remote: RemoteStore, summary: PullSummary): Promise<void> {
  try {
    await pullTable(
      remote,
      'schedules',
      'schedule',
      SCHEDULES_CURSOR_KEY,
      (after, limit, ids) => remote.pullSchedules(after, limit, ids),
      (row) =>
        applyScheduleRow(
          'schedule',
          row.schedule,
          row.meta.revision,
          (id) => db.schedules.get(id),
          (schedule) => db.schedules.put(schedule),
          sameSchedule,
        ),
      summary,
    )
    await pullTable(
      remote,
      'schedule_subjects',
      'scheduleSubject',
      SUBJECTS_CURSOR_KEY,
      (after, limit, ids) => remote.pullScheduleSubjects(after, limit, ids),
      (row) =>
        applyScheduleRow(
          'scheduleSubject',
          row.subject,
          row.meta.revision,
          (id) => db.scheduleSubjects.get(id),
          (subject) => db.scheduleSubjects.put(subject),
          sameSubject,
        ),
      summary,
    )
  } catch (error) {
    if (!(error instanceof RemoteError && error.kind === 'server')) throw error
  }
}

// Brings to this device what changed in the account. A thing that changed here and there is never
// overwritten: it is held back (see applyOne). If the connection fails in the middle, what was
// applied stays, the place it got to is saved, and the next time goes on from there.
// With `only`, just those parts are asked for (a change that was heard in real time says where it
// is, so there is no need to ask for the rest). Without it, everything is.
export async function pullChanges(
  remote: RemoteStore,
  only?: ReadonlySet<PullGroup>,
): Promise<PullSummary> {
  const summary: PullSummary = { applied: 0, conflicts: 0, stopped: null }
  const wants = (group: PullGroup) => only === undefined || only.has(group)
  try {
    if (wants('tags')) await pullTags(remote, summary)
    if (wants('folders'))
      await pullTable(
        remote,
        'folders',
        'folder',
        FOLDERS_CURSOR_KEY,
        (after, limit, ids) => remote.pullFolders(after, limit, ids),
        (row) =>
          applyOne(
            'folder',
            row,
            row.folder,
            (id) => db.folders.get(id),
            (folder) => db.folders.put(folder),
            sameFolder,
          ),
        summary,
      )
    if (wants('notes'))
      await pullTable(
        remote,
        'notes',
        'note',
        NOTES_CURSOR_KEY,
        (after, limit, ids) => remote.pullNotes(after, limit, ids),
        async (row) => {
          // A server that was not updated yet says nothing of tags: the note keeps the ones it has.
          const note = row.hasTags
            ? row.note
            : { ...row.note, tagIds: (await db.notes.get(row.note.id))?.tagIds ?? [] }
          return applyOne(
            'note',
            { ...row, note },
            note,
            (id) => db.notes.get(id),
            (saved) => db.notes.put(saved),
            sameNote,
          )
        },
        summary,
      )
    if (wants('pins')) await pullPins(remote, summary)
    if (wants('schedules')) await pullSchedules(remote, summary)
    if (wants('noteSubjects')) await pullNoteSubjects(remote, summary)
    if (wants('noteVersions')) await pullNoteVersions(remote, summary)
    if (wants('attachments')) await pullAttachments(remote, summary)
    // The notes deleted for good on other devices, before the pictures so none is downloaded for a
    // note that is going away.
    if (wants('purges')) await pullPurgeTable(remote, summary)
    // Pictures last, so the notes that show them are already here.
    if (wants('images')) await pullImageTable(remote, summary)
  } catch (error) {
    summary.stopped = stopFor(error)
  }
  return summary
}
