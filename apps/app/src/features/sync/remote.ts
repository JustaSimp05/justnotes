import type { FolderUpload, NoteUpload, RemoteFolder, RemoteNote } from './rows'

// The answer to sending a note or a folder.
//   saved     it is on the server now; `remote` is how the server has it
//   conflict  the server has another version that this device did not know; nothing was written
export type PushResult<T> = { status: 'saved'; remote: T } | { status: 'conflict'; remote: T }

export type RemoteErrorKind =
  // No internet, or the server cannot be reached. Try again later.
  | 'offline'
  // Nobody is signed in, or the session is not valid any more.
  | 'auth'
  // The server answered something that was not expected.
  | 'server'

export class RemoteError extends Error {
  readonly kind: RemoteErrorKind

  constructor(kind: RemoteErrorKind, message: string) {
    super(message)
    this.name = 'RemoteError'
    this.kind = kind
  }
}

// What the sync needs from the server. The app uses Supabase; tests use a fake one.
export type RemoteStore = {
  pushNote: (row: NoteUpload, baseRevision: number) => Promise<PushResult<RemoteNote>>
  pushFolder: (row: FolderUpload, baseRevision: number) => Promise<PushResult<RemoteFolder>>
  // What changed on the server after that place in the order of changes, oldest first, at most
  // `limit` rows. Rows that are not valid are left out.
  pullNotes: (afterSeq: number, limit: number) => Promise<RemoteNote[]>
  pullFolders: (afterSeq: number, limit: number) => Promise<RemoteFolder[]>
}
