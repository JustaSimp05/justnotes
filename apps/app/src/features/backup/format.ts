import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Zippable } from 'fflate'
import { BackupError } from './types'
import type { BackupData, BackupImage, BackupInfo } from './types'
import {
  asArray,
  asRecord,
  readAttachmentMeta,
  readFolder,
  readImageMeta,
  readNote,
  readNoteSubject,
  readPin,
  readSchedule,
  readScheduleSubject,
  readTag,
} from './validate'

// The layout of the zip, so a backup can be read by hand too:
//   backup.json     the notes, folders, tags, schedules and the list of pictures, as text
//   images/<id>     the file of each picture, as it is
export const BACKUP_FORMAT_VERSION = 1
export const BACKUP_FILE = 'backup.json'
const IMAGES_FOLDER = 'images/'
const FILES_FOLDER = 'files/'
const APP_NAME = 'justnotes'

// What a backup may hold when it is read. A zip can say it is small and unpack into gigabytes, so
// the size is checked before anything is unpacked.
export const MAX_UNPACKED_BYTES = 512 * 1024 * 1024
export const MAX_FILES = 100_000

export function backupFileName(now: number): string {
  const date = new Date(now)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `justnotes-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`
}

export function packBackup(
  data: BackupData,
  { now, appVersion }: { now: number; appVersion: string },
): Uint8Array {
  const files: Zippable = {}
  const pictures = data.images.map(({ bytes, ...meta }) => {
    // Pictures are already compressed, so they are stored as they are.
    files[`${IMAGES_FOLDER}${meta.id}`] = [bytes, { level: 0 }]
    return meta
  })
  const attached = data.attachments.map(({ bytes, ...meta }) => {
    files[`${FILES_FOLDER}${meta.id}`] = bytes
    return meta
  })
  const manifest = {
    app: APP_NAME,
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: now,
    appVersion,
    notes: data.notes,
    folders: data.folders,
    tags: data.tags,
    images: pictures,
    attachments: attached,
    pins: data.pins,
    noteSubjects: data.noteSubjects,
    schedules: data.schedules,
    scheduleSubjects: data.scheduleSubjects,
  }
  files[BACKUP_FILE] = strToU8(JSON.stringify(manifest))
  return zipSync(files)
}

function unzip(bytes: Uint8Array, maxBytes: number): Record<string, Uint8Array> {
  let total = 0
  let count = 0
  try {
    return unzipSync(bytes, {
      filter(file) {
        count += 1
        total += file.originalSize
        if (count > MAX_FILES || total > maxBytes) {
          throw new BackupError('corrupt', 'The backup is too big to be read')
        }
        return true
      },
    })
  } catch (error) {
    if (error instanceof BackupError) throw error
    throw new BackupError('not-a-zip', 'The file is not a zip')
  }
}

function unique<T extends { id: string }>(items: T[], what: string): T[] {
  return uniqueBy(items, (item) => item.id, what)
}

function uniqueBy<T>(items: T[], key: (item: T) => string, what: string): T[] {
  if (new Set(items.map(key)).size !== items.length) {
    throw new BackupError('corrupt', `The backup is broken: a ${what} appears twice`)
  }
  return items
}

// Reads a backup. It throws a BackupError, never anything else, and never returns something
// half read: either the whole backup is good or none of it is used.
export function unpackBackup(
  bytes: Uint8Array,
  { maxBytes = MAX_UNPACKED_BYTES }: { maxBytes?: number } = {},
): { data: BackupData; info: BackupInfo } {
  const files = unzip(bytes, maxBytes)
  const file = files[BACKUP_FILE]
  if (file === undefined) throw new BackupError('not-a-backup', 'The zip is not a backup')

  let json: unknown
  try {
    json = JSON.parse(strFromU8(file))
  } catch {
    throw new BackupError('corrupt', 'The backup is broken: backup.json is not readable')
  }
  const manifest = asRecord(json, 'backup.json')
  if (manifest.app !== APP_NAME) throw new BackupError('not-a-backup', 'The zip is not a backup')
  const formatVersion = manifest.formatVersion
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1) {
    throw new BackupError('corrupt', 'The backup is broken: its version is not valid')
  }
  if (formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError('newer-format', 'The backup was made by a newer version of the app')
  }
  const createdAt = manifest.createdAt
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) {
    throw new BackupError('corrupt', 'The backup is broken: its date is not valid')
  }

  const images: BackupImage[] = unique(
    asArray(manifest.images, 'images').map(readImageMeta),
    'picture',
  ).map((meta) => {
    const bytes = files[`${IMAGES_FOLDER}${meta.id}`]
    if (bytes === undefined) {
      throw new BackupError('corrupt', 'The backup is broken: the file of a picture is missing')
    }
    return { ...meta, bytes }
  })

  // Older backups have no attached files.
  const attachments = unique(
    asArray(manifest.attachments ?? [], 'attachments').map(readAttachmentMeta),
    'attached file',
  ).map((meta) => {
    const bytes = files[`${FILES_FOLDER}${meta.id}`]
    if (bytes === undefined) {
      throw new BackupError('corrupt', 'The backup is broken: an attached file is missing')
    }
    return { ...meta, bytes }
  })

  return {
    data: {
      notes: unique(asArray(manifest.notes, 'notes').map(readNote), 'note'),
      folders: unique(asArray(manifest.folders, 'folders').map(readFolder), 'folder'),
      tags: unique(asArray(manifest.tags, 'tags').map(readTag), 'tag'),
      images,
      attachments,
      // Older backups have no pins.
      pins: uniqueBy(asArray(manifest.pins ?? [], 'pins').map(readPin), (pin) => pin.noteId, 'pin'),
      // Older backups have no subjects of notes.
      noteSubjects: uniqueBy(
        asArray(manifest.noteSubjects ?? [], 'noteSubjects').map(readNoteSubject),
        (link) => link.noteId,
        'subject of a note',
      ),
      // Older backups have no schedules.
      schedules: unique(
        asArray(manifest.schedules ?? [], 'schedules').map(readSchedule),
        'schedule',
      ),
      scheduleSubjects: unique(
        asArray(manifest.scheduleSubjects ?? [], 'scheduleSubjects').map(readScheduleSubject),
        'subject',
      ),
    },
    info: {
      formatVersion,
      createdAt,
      appVersion: typeof manifest.appVersion === 'string' ? manifest.appVersion : '',
    },
  }
}
