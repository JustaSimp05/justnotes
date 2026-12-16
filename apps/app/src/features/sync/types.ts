export type ChangeKind = 'note' | 'folder'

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
