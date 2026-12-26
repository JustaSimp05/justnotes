import type { Attachment } from '../attachments/types'
import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'

// A picture of a note, with its file as bytes (the app keeps it as a Blob).
export type BackupImage = {
  id: string
  noteId: string
  mimeType: string
  width: number
  height: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
  bytes: Uint8Array
}

// An attached file, with its content as bytes.
export type BackupAttachment = Omit<Attachment, 'blob'> & { bytes: Uint8Array }

// Everything a backup holds. Notes and pictures in the trash are part of it, and so are the pinned
// notes with their order; the settings, the PINs of the folders and the account are not (a PIN
// belongs to one device, the account signs in again). A backup made before notes could be pinned
// has no pins, and is read the same; so is one made before the schedules existed.
export type BackupData = {
  notes: Note[]
  folders: Folder[]
  tags: Tag[]
  images: BackupImage[]
  attachments: BackupAttachment[]
  pins: Pin[]
  // The subject of each note.
  noteSubjects: NoteSubject[]
  schedules: Schedule[]
  scheduleSubjects: ScheduleSubject[]
}

// What the backup says about itself, apart from its data.
export type BackupInfo = {
  formatVersion: number
  // When the backup was made, in milliseconds.
  createdAt: number
  // The version of the app that made it.
  appVersion: string
}

export type BackupErrorCode =
  // It is not a zip file.
  | 'not-a-zip'
  // It is a zip, but not a JustNotes backup.
  | 'not-a-backup'
  // It was made by a newer version of the app, which this one cannot read safely.
  | 'newer-format'
  // It is a backup, but something in it is broken, missing or too big.
  | 'corrupt'

export class BackupError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode, message: string) {
    super(message)
    this.name = 'BackupError'
    this.code = code
  }
}
