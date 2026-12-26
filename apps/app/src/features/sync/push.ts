import { db } from '../notes/db'
import { recordFolderConflict, recordNoteConflict } from './conflicts'
import { dropPurgedNote, keepAsNewNote } from './purged'
import { clearSent, listPending } from './pending'
import { RemoteError } from './remote'
import type { RemoteStore } from './remote'
import {
  toFolderRow,
  toImageRow,
  toNoteRow,
  toNoteSubjectRow,
  toNoteVersionRow,
  toAttachmentRow,
  toPinRow,
  toScheduleRow,
  toScheduleSubjectRow,
  toTagRow,
} from './rows'
import type { DeviceInfo } from './rows'
import { FILES_TO_REMOVE_KEY, IMAGES_CURSOR_KEY } from './link'
import type { PendingChange, PurgeEntry } from './types'

export type PushStop =
  // No connection: it will be tried again later.
  | 'offline'
  // Not signed in, or the session is not valid.
  | 'auth'
  | 'error'

export type PushSummary = {
  // How many things are now on the server.
  saved: number
  // How many were held back because the server has another version.
  conflicts: number
  // Why it stopped before the end, or null when it went through everything.
  stopped: PushStop | null
}

function stopFor(error: unknown): PushStop {
  if (error instanceof RemoteError) return error.kind === 'server' ? 'error' : error.kind
  return 'error'
}

async function sendOne(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange & { kind: 'note' | 'folder' },
) {
  const known = await db.serverRevisions.get([change.kind, change.id])
  const base = known?.revision ?? 0
  if (change.kind === 'note') {
    const note = await db.notes.get(change.id)
    return note ? await remote.pushNote(toNoteRow(note, device), base) : null
  }
  const folder = await db.folders.get(change.id)
  return folder ? await remote.pushFolder(toFolderRow(folder, device), base) : null
}

// What can be sent now: everything that is not held by a conflict, plus what is held but whose
// other version was never kept (it is asked again, which writes nothing, to get that version).
async function listToSend(): Promise<PendingChange[]> {
  const kept = new Set((await db.conflicts.toArray()).map((c) => `${c.kind}:${c.id}`))
  return (await listPending()).filter(
    (change) => !change.held || !kept.has(`${change.kind}:${change.id}`),
  )
}

// A picture goes in two steps, file first and data after, so nobody can see the data of a picture
// whose file is not there. A picture that was sent before only sends its data again (it changed
// from deleted to not deleted or the other way). It never conflicts: if another device changed
// "deleted or not" more recently, the server says so and this device follows it, unless the user
// changed the picture again in the meantime.
// Returns false when there was nothing to send.
async function sendImage(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const image = await db.images.get(change.id)
  if (!image) {
    // The picture is not on this device any more, so there is nothing to send.
    await clearSent([change])
    return false
  }
  const known = await db.serverRevisions.get(['image', change.id])
  if (!known) await remote.uploadImage(image.id, image.blob)
  const saved = await remote.pushImage(toImageRow(image, device))
  if ('status' in saved) {
    // The note of the picture was deleted for good. A picture of a note in the trash goes with it;
    // one of a note that is alive means the note has to be kept as a new one.
    const note = await db.notes.get(image.noteId)
    if (note && note.deletedAt === null) await keepAsNewNote(note.id)
    else await db.images.delete(image.id)
    await clearSent([change])
    return false
  }
  await db.transaction('rw', db.images, db.serverRevisions, db.pending, async () => {
    await db.serverRevisions.put({ kind: 'image', id: change.id, revision: saved.meta.revision })
    const current = await db.pending.get(['image', change.id])
    const unchanged = current?.version === change.version
    if (unchanged && saved.image.updatedAt > image.updatedAt) {
      // Written straight to the table: what the server decided is not a change to send back.
      await db.images.update(image.id, {
        deletedAt: saved.image.deletedAt,
        updatedAt: saved.image.updatedAt,
      })
    }
    await clearSent([change])
  })
  return true
}

// Tells the server that a note was deleted for good. If the server says the note was brought back
// from the trash on another device meanwhile, the note is brought back here too, with its pictures
// (they are asked for again, because this device threw them away): the work of the other device
// is never undone.
async function sendPurge(remote: RemoteStore, device: DeviceInfo, entry: PurgeEntry) {
  const result = await remote.purgeNote(entry.id, entry.deletedAt, entry.purgedAt, device)
  await db.transaction('rw', [db.notes, db.serverRevisions, db.syncState, db.purges], async () => {
    if (result.status === 'not-deleted' && !(await db.notes.get(entry.id))) {
      await db.notes.put(result.remote.note)
      await db.serverRevisions.put({
        kind: 'note',
        id: entry.id,
        revision: result.remote.meta.revision,
      })
      for (const imageId of entry.imageIds) await db.serverRevisions.delete(['image', imageId])
      await db.syncState.put({ key: IMAGES_CURSOR_KEY, value: '0' })
    }
    if (result.status === 'purged') {
      await db.syncState.put({ key: FILES_TO_REMOVE_KEY, value: '1' })
    }
    await db.purges.delete(entry.id)
  })
}

// Removes the files of the pictures of the notes deleted for good, when the server has some to
// remove. Until none is left it is tried again on each round.
async function removeFiles(remote: RemoteStore) {
  if (!(await db.syncState.get(FILES_TO_REMOVE_KEY))) return
  if ((await remote.removePurgedFiles()) === 0) await db.syncState.delete(FILES_TO_REMOVE_KEY)
}

type NoteOrFolderChange = PendingChange & { kind: 'note' | 'folder' }

function isNoteOrFolder(change: PendingChange): change is NoteOrFolderChange {
  return change.kind === 'note' || change.kind === 'folder'
}

// Sends a tag. The server keeps the most recent change, so there is nothing to fight about: if its
// tag is more recent than this one, this device follows it, unless the tag changed here again in
// the meantime. Returns false when there was nothing to send.
async function sendTag(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const tag = await db.tags.get(change.id)
  if (!tag) {
    await clearSent([change])
    return false
  }
  const saved = await remote.pushTag(toTagRow(tag, device))
  await db.transaction('rw', db.tags, db.serverRevisions, db.pending, async () => {
    await db.serverRevisions.put({ kind: 'tag', id: change.id, revision: saved.meta.revision })
    const current = await db.pending.get(['tag', change.id])
    // Written straight to the table: what the server decided is not a change to send back.
    if (current?.version === change.version && saved.tag.updatedAt > tag.updatedAt) {
      await db.tags.put(saved.tag)
    }
    await clearSent([change])
  })
  return true
}

// Tags go first, so a note never arrives before the tags it has. A server that was not updated yet
// (it has no tags) refuses them: that is not an error of the round, the tags wait on the list.
async function sendTags(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
  summary: PushSummary,
): Promise<void> {
  for (const change of changes.filter((candidate) => candidate.kind === 'tag')) {
    try {
      if (await sendTag(remote, device, change)) summary.saved += 1
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'server') return
      throw error
    }
  }
}

// Sends a pinned note, like a tag: the server keeps the most recent change. A pin whose note is
// not on this device any more has nothing to say, so it is dropped from the list.
async function sendPin(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const pin = await db.pins.get(change.id)
  if (!pin || !(await db.notes.get(change.id))) {
    await clearSent([change])
    return false
  }
  const saved = await remote.pushPin(toPinRow(pin, device))
  await db.transaction('rw', db.pins, db.serverRevisions, db.pending, async () => {
    await db.serverRevisions.put({ kind: 'pin', id: change.id, revision: saved.meta.revision })
    const current = await db.pending.get(['pin', change.id])
    // Written straight to the table: what the server decided is not a change to send back.
    if (current?.version === change.version && saved.pin.updatedAt > pin.updatedAt) {
      await db.pins.put(saved.pin)
    }
    await clearSent([change])
  })
  return true
}

// The pins go after the notes. A server that was not updated yet (it has no pins) refuses them:
// that is not an error of the round, the pins wait on the list.
async function sendPins(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
  summary: PushSummary,
): Promise<void> {
  for (const change of changes.filter((candidate) => candidate.kind === 'pin')) {
    try {
      if (await sendPin(remote, device, change)) summary.saved += 1
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'server') return
      throw error
    }
  }
}

// Sends the subject of a note, like a pin: the server keeps the most recent change.
async function sendNoteSubject(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const link = await db.noteSubjects.get(change.id)
  if (!link || !(await db.notes.get(change.id))) {
    await clearSent([change])
    return false
  }
  const saved = await remote.pushNoteSubject(toNoteSubjectRow(link, device))
  await db.transaction('rw', db.noteSubjects, db.serverRevisions, db.pending, async () => {
    const revision = saved.meta.revision
    await db.serverRevisions.put({ kind: 'noteSubject', id: change.id, revision })
    const current = await db.pending.get(['noteSubject', change.id])
    if (current?.version === change.version && saved.link.updatedAt > link.updatedAt) {
      await db.noteSubjects.put(saved.link)
    }
    await clearSent([change])
  })
  return true
}

// Like the pins: a server without their table refuses them, and they wait on the list.
async function sendNoteSubjects(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
  summary: PushSummary,
): Promise<void> {
  for (const change of changes.filter((candidate) => candidate.kind === 'noteSubject')) {
    try {
      if (await sendNoteSubject(remote, device, change)) summary.saved += 1
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'server') return
      throw error
    }
  }
}

// Sends a schedule, like a tag: the server keeps the most recent change, so there is nothing to
// fight about. A schedule that is not on this device any more has nothing to say.
async function sendSchedule(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const schedule = await db.schedules.get(change.id)
  if (!schedule) {
    await clearSent([change])
    return false
  }
  const saved = await remote.pushSchedule(toScheduleRow(schedule, device))
  await db.transaction('rw', db.schedules, db.serverRevisions, db.pending, async () => {
    await db.serverRevisions.put({
      kind: 'schedule',
      id: change.id,
      revision: saved.meta.revision,
    })
    const current = await db.pending.get(['schedule', change.id])
    // Written straight to the table: what the server decided is not a change to send back.
    if (current?.version === change.version && saved.schedule.updatedAt > schedule.updatedAt) {
      await db.schedules.put(saved.schedule)
    }
    await clearSent([change])
  })
  return true
}

async function sendSubject(
  remote: RemoteStore,
  device: DeviceInfo,
  change: PendingChange,
): Promise<boolean> {
  const subject = await db.scheduleSubjects.get(change.id)
  if (!subject) {
    await clearSent([change])
    return false
  }
  const saved = await remote.pushScheduleSubject(toScheduleSubjectRow(subject, device))
  await db.transaction('rw', db.scheduleSubjects, db.serverRevisions, db.pending, async () => {
    await db.serverRevisions.put({
      kind: 'scheduleSubject',
      id: change.id,
      revision: saved.meta.revision,
    })
    const current = await db.pending.get(['scheduleSubject', change.id])
    if (current?.version === change.version && saved.subject.updatedAt > subject.updatedAt) {
      await db.scheduleSubjects.put(saved.subject)
    }
    await clearSent([change])
  })
  return true
}

// The schedules go first and then their subjects. A server that was not updated yet (it has no
// schedules) refuses them: that is not an error of the round, they wait on the list until the
// server is updated, and nothing is lost meanwhile.
async function sendSchedules(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
  summary: PushSummary,
): Promise<void> {
  const kinds = [
    ['schedule', sendSchedule],
    ['scheduleSubject', sendSubject],
  ] as const
  for (const [kind, send] of kinds) {
    for (const change of changes.filter((candidate) => candidate.kind === kind)) {
      try {
        if (await send(remote, device, change)) summary.saved += 1
      } catch (error) {
        if (error instanceof RemoteError && error.kind === 'server') return
        throw error
      }
    }
  }
}

// Sends one note or folder. A conflict is counted and the thing is held back.
async function pushNoteOrFolder(
  remote: RemoteStore,
  device: DeviceInfo,
  change: NoteOrFolderChange,
  summary: PushSummary,
): Promise<void> {
  const result = await sendOne(remote, device, change)
  if (result === null) {
    // The note or folder is not on this device any more, so there is nothing to send.
    await clearSent([change])
    return
  }
  if (result.status === 'purged') {
    // The note was deleted for good on another device. A note in the trash is dropped here too; a
    // note that is alive is kept as a new note, so nothing the user wrote is lost.
    const note = await db.notes.get(change.id)
    if (note && note.deletedAt === null) await keepAsNewNote(change.id)
    else await dropPurgedNote(change.id)
    return
  }
  if (result.status === 'conflict') {
    // Both versions are kept: this device's stays as it is, and the server's is saved.
    if ('note' in result.remote) await recordNoteConflict(result.remote)
    else await recordFolderConflict(result.remote)
    summary.conflicts += 1
    return
  }
  // The new revision and the end of the wait are saved together.
  await db.transaction('rw', db.serverRevisions, db.pending, db.conflicts, async () => {
    await db.conflicts.delete([change.kind, change.id])
    await db.serverRevisions.put({
      kind: change.kind,
      id: change.id,
      revision: result.remote.meta.revision,
    })
    await clearSent([change])
  })
  summary.saved += 1
}

// Sends the attached files. A server that cannot take them yet refuses, and they wait.
async function sendAttachments(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
  summary: PushSummary,
): Promise<void> {
  for (const change of changes.filter((candidate) => candidate.kind === 'attachment')) {
    const file = await db.attachments.get(change.id)
    if (!file) {
      await clearSent([change])
      continue
    }
    try {
      const known = await db.serverRevisions.get(['attachment', file.id])
      if (!known) await remote.uploadAttachment(file.id, file.blob)
      const saved = await remote.pushAttachment(toAttachmentRow(file, device))
      if ('status' in saved) {
        // The note was deleted for good. A live one has to be kept as a new one, like its pictures.
        const note = await db.notes.get(file.noteId)
        if (note && note.deletedAt === null) await keepAsNewNote(note.id)
        else await db.attachments.delete(file.id)
        await clearSent([change])
        continue
      }
      await db.transaction('rw', db.attachments, db.serverRevisions, db.pending, async () => {
        const revision = saved.meta.revision
        await db.serverRevisions.put({ kind: 'attachment', id: file.id, revision })
        const current = await db.pending.get(['attachment', file.id])
        const { updatedAt, deletedAt } = saved.attachment
        if (current?.version === change.version && updatedAt > file.updatedAt) {
          await db.attachments.update(file.id, { updatedAt, deletedAt })
        }
        await clearSent([change])
      })
      summary.saved += 1
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'server') return
      throw error
    }
  }
}

// Sends the history of the notes. A server without its table refuses it, and it waits.
async function sendNoteVersions(
  remote: RemoteStore,
  device: DeviceInfo,
  changes: PendingChange[],
): Promise<void> {
  for (const change of changes.filter((candidate) => candidate.kind === 'noteVersion')) {
    const version = await db.noteVersions.get(change.id)
    if (!version) {
      await clearSent([change])
      continue
    }
    try {
      await remote.pushNoteVersion(toNoteVersionRow(version, device))
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'server') return
      throw error
    }
    // Not counted as saved: it is not a change of the user, only the memory of one.
    await clearSent([change])
  }
}

// Sends what changed on this device. It never overwrites the work of another device: if the server
// has a version this device did not know, that thing is held back (nothing is written, nothing is
// lost) and the rest goes on. A thing is only forgotten after the server says it has it. Notes and
// folders go before the pictures, so a note never arrives after what it shows.
export async function pushPending(remote: RemoteStore, device: DeviceInfo): Promise<PushSummary> {
  const summary: PushSummary = { saved: 0, conflicts: 0, stopped: null }
  const toSend = await listToSend()
  try {
    await sendTags(remote, device, toSend, summary)
    for (const change of toSend.filter(isNoteOrFolder)) {
      await pushNoteOrFolder(remote, device, change, summary)
    }
    await sendPins(remote, device, toSend, summary)
    await sendSchedules(remote, device, toSend, summary)
    // After the notes and the subjects they join.
    await sendNoteSubjects(remote, device, toSend, summary)
    await sendNoteVersions(remote, device, toSend)
    await sendAttachments(remote, device, toSend, summary)
    for (const change of toSend.filter((candidate) => candidate.kind === 'image')) {
      if (await sendImage(remote, device, change)) summary.saved += 1
    }
    for (const entry of await db.purges.toArray()) {
      await sendPurge(remote, device, entry)
      summary.saved += 1
    }
    await removeFiles(remote)
  } catch (error) {
    // Nothing is lost: what was not sent is still on the list and goes next time.
    summary.stopped = stopFor(error)
  }
  return summary
}
