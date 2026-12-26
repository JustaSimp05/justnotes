import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'

export type ChangeKind =
  | 'note'
  | 'folder'
  | 'image'
  | 'tag'
  | 'pin'
  | 'noteSubject'
  | 'noteVersion'
  | 'attachment'
  | 'schedule'
  | 'scheduleSubject'

// What can be in conflict: a picture never changes, so it has no versions to keep.
export type ConflictKind = 'note' | 'folder'

// A note or a folder that changed on this device and has not been sent yet. There is one per
// thing, however many times it changed: what is sent is its latest state, read when it is sent.
export type PendingChange = {
  kind: ChangeKind
  id: string
  // Goes up each time the same thing changes again, so a change made while the previous one was
  // being sent is not mistaken for it.
  version: number
  queuedAt: number
  // The server has a different version that this device did not know. It is not sent, so nothing
  // is overwritten, until the conflict is solved.
  held?: boolean
}

// The revision of a note or folder that this device last saw on the server. A change is only sent
// on top of that revision, so it cannot overwrite what another device did.
export type ServerRevision = {
  kind: ChangeKind
  id: string
  revision: number
}

// Small facts about the sync of this device (its id, the last change received...).
export type SyncStateEntry = {
  key: string
  value: string
}

// A note that was deleted for good on this device, and the server has not been told yet. The note
// is not here any more, so this keeps what is needed to tell the server and to undo it if the note
// was brought back from the trash on another device meanwhile.
export type PurgeEntry = {
  // The id of the note.
  id: string
  // When the note was put in the trash, and when it was deleted for good, in milliseconds.
  deletedAt: number
  purgedAt: number
  // The pictures the note had on this device.
  imageIds: string[]
}

type ConflictBase = {
  id: string
  // The revision of the server that this is the copy of.
  remoteRevision: number
  // The device that wrote that version, when it is known.
  remoteDevice: { id: string | null; name: string | null }
  detectedAt: number
}

// A note or a folder that changed on this device and on the server without either knowing about
// the other. The version of this device stays where it is; this is the full version of the server,
// kept so the user can see both and decide. Nothing is ever overwritten or deleted on its own.
export type ConflictRecord =
  | (ConflictBase & { kind: 'note'; remote: Note })
  | (ConflictBase & { kind: 'folder'; remote: Folder })
