import { db } from '../notes/db'
import { recordChange } from './pending'

// Which account the notes of this device are linked to. The first sign in sends everything that
// is here to the account. A different account never gets the notes of the first one without the
// user saying so, because a device can be lent: the notes of one person must not end up in the
// account of another by accident.

const LINKED_KEY = 'linkedAccount'
const DECLINED_KEY = 'declinedAccount'
// Set once the pictures that were on the device before they could sync have been written down.
const PICTURES_QUEUED_KEY = 'picturesQueued'
// Where this device got to in the changes of each table of the account.
// Set when the server was told about a note deleted for good: the files of its pictures may still
// be in the storage, and are removed on the next round. Cleared when none is left.
export const FILES_TO_REMOVE_KEY = 'filesToRemove'
export const NOTES_CURSOR_KEY = 'cursor.notes'
export const FOLDERS_CURSOR_KEY = 'cursor.folders'
export const IMAGES_CURSOR_KEY = 'cursor.images'
export const PURGES_CURSOR_KEY = 'cursor.purges'
export const TAGS_CURSOR_KEY = 'cursor.tags'
export const PINS_CURSOR_KEY = 'cursor.pins'
export const NOTE_SUBJECTS_CURSOR_KEY = 'cursor.noteSubjects'
export const NOTE_VERSIONS_CURSOR_KEY = 'cursor.noteVersions'
export const ATTACHMENTS_CURSOR_KEY = 'cursor.attachments'
export const SCHEDULES_CURSOR_KEY = 'cursor.schedules'
export const SUBJECTS_CURSOR_KEY = 'cursor.scheduleSubjects'
// Set once the schedules that were on the device before they could sync have been written down.
const SCHEDULES_QUEUED_KEY = 'schedulesQueued'

export type LinkGate =
  // This device is already linked to this account: changes go and come as usual.
  | 'ready'
  // Nobody was linked before: the notes of this device go to this account.
  | 'first-time'
  // Another account was linked before: the user has to choose.
  | 'choose'
  // The user chose not to send the notes of this device to this account: sync stays paused.
  | 'declined'

function emailKey(email: string): string {
  return email.trim().toLowerCase()
}

// An account is remembered by its id, which stays when the user changes the email. The email is
// used when the id is not known.
function accountKey(email: string, userId: string | null): string {
  return userId ?? emailKey(email)
}

export async function getLinkGate(email: string, userId: string | null = null): Promise<LinkGate> {
  const account = accountKey(email, userId)
  const linked = await db.syncState.get(LINKED_KEY)
  if (linked?.value === account) return 'ready'
  if (!linked) return 'first-time'
  // Older versions remembered the account by its email: it is written down again by its id, so a
  // later change of email is not taken for another account.
  if (linked.value === emailKey(email)) {
    await db.syncState.put({ key: LINKED_KEY, value: account })
    return 'ready'
  }
  const declined = await db.syncState.get(DECLINED_KEY)
  const refused = declined?.value === account || declined?.value === emailKey(email)
  return refused ? 'declined' : 'choose'
}

// Writes down every note and folder, deleted ones too, so the trash goes with them.
async function enqueueEverything(now: number): Promise<void> {
  for (const id of await db.notes.toCollection().primaryKeys()) {
    await recordChange('note', id, now)
  }
  for (const id of await db.folders.toCollection().primaryKeys()) {
    await recordChange('folder', id, now)
  }
  for (const id of await db.images.toCollection().primaryKeys()) {
    await recordChange('image', id, now)
  }
  for (const id of await db.tags.toCollection().primaryKeys()) {
    await recordChange('tag', id, now)
  }
  for (const id of await db.pins.toCollection().primaryKeys()) {
    await recordChange('pin', id, now)
  }
  for (const id of await db.noteSubjects.toCollection().primaryKeys()) {
    await recordChange('noteSubject', id, now)
  }
  for (const id of await db.attachments.toCollection().primaryKeys()) {
    await recordChange('attachment', id, now)
  }
  for (const id of await db.noteVersions.toCollection().primaryKeys()) {
    await recordChange('noteVersion', id, now)
  }
  for (const id of await db.schedules.toCollection().primaryKeys()) {
    await recordChange('schedule', id, now)
  }
  for (const id of await db.scheduleSubjects.toCollection().primaryKeys()) {
    await recordChange('scheduleSubject', id, now)
  }
}

// Links this device to the account and sends everything that is here. Nothing is deleted: the
// notes stay on the device, and what the account already has is never overwritten (a note that
// exists on both sides becomes a conflict, see push).
export async function linkAccount(
  email: string,
  now: number = Date.now(),
  userId: string | null = null,
): Promise<void> {
  const account = accountKey(email, userId)
  await db.transaction(
    'rw',
    [
      db.notes,
      db.folders,
      db.tags,
      db.pins,
      db.noteSubjects,
      db.noteVersions,
      db.attachments,
      db.schedules,
      db.scheduleSubjects,
      db.images,
      db.pending,
      db.serverRevisions,
      db.syncState,
      db.conflicts,
    ],
    async () => {
      const linked = await db.syncState.get(LINKED_KEY)
      if (linked?.value === account || linked?.value === emailKey(email)) return
      // What this device knew of the server belonged to the other account.
      await db.serverRevisions.clear()
      await db.syncState.bulkDelete([
        NOTES_CURSOR_KEY,
        FOLDERS_CURSOR_KEY,
        IMAGES_CURSOR_KEY,
        TAGS_CURSOR_KEY,
        PINS_CURSOR_KEY,
        NOTE_SUBJECTS_CURSOR_KEY,
        NOTE_VERSIONS_CURSOR_KEY,
        ATTACHMENTS_CURSOR_KEY,
        SCHEDULES_CURSOR_KEY,
        SUBJECTS_CURSOR_KEY,
      ])
      await db.pending.clear()
      // The versions kept for conflicts belonged to the other account too.
      await db.conflicts.clear()
      await enqueueEverything(now)
      await db.syncState.put({ key: LINKED_KEY, value: account })
      // Everything, pictures included, was written down just above.
      await db.syncState.put({ key: PICTURES_QUEUED_KEY, value: '1' })
      await db.syncState.put({ key: SCHEDULES_QUEUED_KEY, value: '1' })
      await db.syncState.delete(DECLINED_KEY)
    },
  )
}

// Pictures that were saved before they could sync were never written down to be sent, so a device
// that was linked before has them only here. This writes them down, once. After that, every
// picture is written down when it is saved.
export async function queueExistingPictures(now: number = Date.now()): Promise<void> {
  await db.transaction('rw', [db.images, db.pending, db.syncState], async () => {
    if (await db.syncState.get(PICTURES_QUEUED_KEY)) return
    for (const id of await db.images.toCollection().primaryKeys()) {
      // One that is already waiting keeps its place.
      if (!(await db.pending.get(['image', id]))) await recordChange('image', id, now)
    }
    await db.syncState.put({ key: PICTURES_QUEUED_KEY, value: '1' })
  })
}

// Schedules made before they could sync were never written down to be sent, so a device that was
// linked before has them only here. This writes them down, once. After that, every change to a
// schedule or a subject is written down when it is made.
export async function queueExistingSchedules(now: number = Date.now()): Promise<void> {
  await db.transaction(
    'rw',
    [db.schedules, db.scheduleSubjects, db.pending, db.syncState],
    async () => {
      if (await db.syncState.get(SCHEDULES_QUEUED_KEY)) return
      for (const id of await db.schedules.toCollection().primaryKeys()) {
        // One that is already waiting keeps its place.
        if (!(await db.pending.get(['schedule', id]))) await recordChange('schedule', id, now)
      }
      for (const id of await db.scheduleSubjects.toCollection().primaryKeys()) {
        if (!(await db.pending.get(['scheduleSubject', id]))) {
          await recordChange('scheduleSubject', id, now)
        }
      }
      await db.syncState.put({ key: SCHEDULES_QUEUED_KEY, value: '1' })
    },
  )
}

// The user does not want the notes of this device in this account. Nothing is sent, and the sync
// stays paused until the user changes their mind.
export async function declineAccount(email: string, userId: string | null = null): Promise<void> {
  await db.syncState.put({ key: DECLINED_KEY, value: accountKey(email, userId) })
}
