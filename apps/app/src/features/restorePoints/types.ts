import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'

// Why a restore point was made. A point the app makes by itself, once in a while, is
// 'automatic'; the rest are safety copies made right before something that could do harm.
export type RestorePointReason = 'automatic' | 'before-import' | 'before-delete' | 'before-restore'

// What a restore point holds: the text side of the notes of the device, trash included. The files
// of the pictures are not copied (they would be repeated in every point); the pins and the
// settings are not either. What is in a locked folder stays out, like in a backup.
export type RestorePointData = {
  notes: Note[]
  folders: Folder[]
  tags: Tag[]
  schedules: Schedule[]
  scheduleSubjects: ScheduleSubject[]
  // The subject of each note. Older points do not have it.
  noteSubjects?: NoteSubject[]
}

// How much there was, for the list: only what was not deleted.
export type RestorePointCounts = {
  notes: number
  folders: number
  tags: number
  schedules: number
  subjects: number
}

export type RestorePoint = {
  id: string
  // When it was made, in milliseconds.
  createdAt: number
  reason: RestorePointReason
  // A short fingerprint of the data, to know when nothing changed since the last point.
  stamp: string
  counts: RestorePointCounts
  data: RestorePointData
}
