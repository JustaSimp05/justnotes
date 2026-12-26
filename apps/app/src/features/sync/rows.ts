import type { Attachment } from '../attachments/types'
import type { Folder } from '../folders/types'
import type { NoteImage } from '../images/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { NoteVersion } from '../history/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject, Weekday } from '../schedules/types'
import { WEEKDAYS } from '../schedules/types'
import type { Tag } from '../tags/types'
import type { Note } from '../notes/types'

// How a note and a folder look in the tables of Supabase (see supabase/migrations). The names
// there are in snake_case, and a folder without a color has null.

export type DeviceInfo = { id: string; name: string }

// What the server adds on every write.
export type RemoteMeta = {
  revision: number
  changeSeq: number
}

export type NoteUpload = {
  id: string
  title: string
  content: string
  folder_id: string | null
  tag_ids: string[]
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type TagUpload = {
  id: string
  name: string
  color: string | null
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

// A pinned note. Its id is the id of the note.
export type PinUpload = {
  id: string
  pin_rank: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type AttachmentUpload = {
  id: string
  note_id: string
  name: string
  mime_type: string
  size: number
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export function toAttachmentRow(file: Attachment, device: DeviceInfo): AttachmentUpload {
  return {
    id: file.id,
    note_id: file.noteId,
    name: file.name,
    mime_type: file.mimeType,
    size: file.size,
    created_at: file.createdAt,
    updated_at: file.updatedAt,
    deleted_at: file.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

// A file as the server describes it, without its content.
export type RemoteAttachment = {
  attachment: Omit<Attachment, 'blob'>
  meta: NonNullable<ReturnType<typeof readMeta>>
  device: ReturnType<typeof readDevice>
}

export function parseAttachmentRow(value: unknown): RemoteAttachment | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.note_id) ||
    !isText(value.name) ||
    !isText(value.mime_type) ||
    !isNumber(value.size) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !(value.deleted_at === null || isNumber(value.deleted_at))
  ) {
    return null
  }
  const attachment = {
    id: value.id,
    noteId: value.note_id,
    name: value.name,
    mimeType: value.mime_type,
    size: value.size,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  return { attachment, meta, device: readDevice(value) }
}

// How a note was at some moment.
export type NoteVersionUpload = {
  id: string
  note_id: string
  title: string
  content: string
  saved_at: number
  created_at: number
  device_id: string
  device_name: string
}

// The subject of a note. Its id is the id of the note.
export type NoteSubjectUpload = {
  id: string
  subject_id: string
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type ScheduleUpload = {
  id: string
  name: string
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type ScheduleSubjectUpload = {
  id: string
  schedule_id: string
  name: string
  days: number[]
  kind: string | null
  modality: string | null
  start_minutes: number | null
  end_minutes: number | null
  room: string
  teacher: string
  color: string
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type FolderUpload = {
  id: string
  name: string
  parent_id: string | null
  color: string | null
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

export type ImageUpload = {
  id: string
  note_id: string
  mime_type: string
  width: number
  height: number
  // Size of the file in bytes.
  size: number
  created_at: number
  updated_at: number
  deleted_at: number | null
  device_id: string
  device_name: string
}

// What is sent. The owner (user_id), the revision and the place in the order of changes are set
// by the server, so they are not sent.
export function toNoteRow(note: Note, device: DeviceInfo): NoteUpload {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    folder_id: note.folderId,
    tag_ids: note.tagIds,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
    deleted_at: note.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toTagRow(tag: Tag, device: DeviceInfo): TagUpload {
  return {
    id: tag.id,
    name: tag.name,
    color: tag.color ?? null,
    created_at: tag.createdAt,
    updated_at: tag.updatedAt,
    deleted_at: tag.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toPinRow(pin: Pin, device: DeviceInfo): PinUpload {
  return {
    id: pin.noteId,
    pin_rank: pin.rank,
    updated_at: pin.updatedAt,
    deleted_at: pin.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toScheduleRow(schedule: Schedule, device: DeviceInfo): ScheduleUpload {
  return {
    id: schedule.id,
    name: schedule.name,
    created_at: schedule.createdAt,
    updated_at: schedule.updatedAt,
    deleted_at: schedule.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toScheduleSubjectRow(
  subject: ScheduleSubject,
  device: DeviceInfo,
): ScheduleSubjectUpload {
  return {
    id: subject.id,
    schedule_id: subject.scheduleId,
    name: subject.name,
    days: subject.days,
    kind: subject.kind,
    modality: subject.modality,
    start_minutes: subject.startMinutes,
    end_minutes: subject.endMinutes,
    room: subject.room,
    teacher: subject.teacher,
    color: subject.color,
    created_at: subject.createdAt,
    updated_at: subject.updatedAt,
    deleted_at: subject.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toFolderRow(folder: Folder, device: DeviceInfo): FolderUpload {
  return {
    id: folder.id,
    name: folder.name,
    parent_id: folder.parentId,
    color: folder.color ?? null,
    created_at: folder.createdAt,
    updated_at: folder.updatedAt,
    deleted_at: folder.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export function toImageRow(image: NoteImage, device: DeviceInfo): ImageUpload {
  return {
    id: image.id,
    note_id: image.noteId,
    mime_type: image.mimeType,
    width: image.width,
    height: image.height,
    size: image.blob.size,
    created_at: image.createdAt,
    updated_at: image.updatedAt,
    deleted_at: image.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

// A picture without its file: the file is kept apart in the storage of the server.
export type ImageInfo = Omit<NoteImage, 'blob'>

export type RemoteImage = {
  image: ImageInfo
  // Size of the file in bytes, to check that what is downloaded is all of it.
  size: number
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

export type RemoteNote = {
  note: Note
  // Whether the row says which tags the note has. A server that was not updated yet does not
  // (its tag list is empty then, and is not to be believed).
  hasTags: boolean
  meta: RemoteMeta
  // The device that wrote this version, shown when there is a conflict.
  device: { id: string | null; name: string | null }
}

// A note that was deleted for good on some device: only its id, and its place in the order of
// changes.
export type RemotePurge = {
  id: string
  changeSeq: number
}

// The least that tells whether this device already has a row: its id and its version.
export type IndexEntry = {
  id: string
  revision: number
  changeSeq: number
}

export type RemoteTag = {
  tag: Tag
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

export type RemotePin = {
  pin: Pin
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

export type RemoteSchedule = {
  schedule: Schedule
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

export type RemoteScheduleSubject = {
  subject: ScheduleSubject
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

export type RemoteFolder = {
  folder: Folder
  meta: RemoteMeta
  device: { id: string | null; name: string | null }
}

type Row = Record<string, unknown>

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value)
const isNumberOrNull = (value: unknown): value is number | null => value === null || isNumber(value)

// The ids of the tags of a note. Anything that is not an id is left out; no list is an empty one.
function readTagIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isText) : []
}

function readMeta(row: Row): RemoteMeta | null {
  return isNumber(row.revision) && isNumber(row.change_seq)
    ? { revision: row.revision, changeSeq: row.change_seq }
    : null
}

function readDevice(row: Row) {
  return {
    id: isText(row.device_id) ? row.device_id : null,
    name: isText(row.device_name) ? row.device_name : null,
  }
}

// What comes from the server is checked before it is trusted: a row that does not have the shape
// of a note is left out (null) instead of ending up in the local database.
export function parseNoteRow(value: unknown): RemoteNote | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.title) ||
    !isText(value.content) ||
    !isTextOrNull(value.folder_id) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  return {
    note: {
      id: value.id,
      title: value.title,
      content: value.content,
      folderId: value.folder_id,
      tagIds: readTagIds(value.tag_ids),
      createdAt: value.created_at,
      updatedAt: value.updated_at,
      deletedAt: value.deleted_at,
    },
    hasTags: Array.isArray(value.tag_ids),
    meta,
    device: readDevice(value),
  }
}

export function parseImageRow(value: unknown): RemoteImage | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.note_id) ||
    !isText(value.mime_type) ||
    !isNumber(value.width) ||
    !isNumber(value.height) ||
    !isNumber(value.size) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  return {
    image: {
      id: value.id,
      noteId: value.note_id,
      mimeType: value.mime_type,
      width: value.width,
      height: value.height,
      createdAt: value.created_at,
      updatedAt: value.updated_at,
      deletedAt: value.deleted_at,
    },
    size: value.size,
    meta,
    device: readDevice(value),
  }
}

export function parseFolderRow(value: unknown): RemoteFolder | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isTextOrNull(value.parent_id) ||
    !isTextOrNull(value.color) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const folder: Folder = {
    id: value.id,
    name: value.name,
    parentId: value.parent_id,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  // The color is only there when there is one, as in the folders made on this device.
  if (value.color !== null) folder.color = value.color
  return { folder, meta, device: readDevice(value) }
}

export function parseTagRow(value: unknown): RemoteTag | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isTextOrNull(value.color) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const tag: Tag = {
    id: value.id,
    name: value.name,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  if (value.color !== null) tag.color = value.color
  return { tag, meta, device: readDevice(value) }
}

export function parsePinRow(value: unknown): RemotePin | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isNumber(value.pin_rank) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const pin: Pin = {
    noteId: value.id,
    rank: value.pin_rank,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  return { pin, meta, device: readDevice(value) }
}

export function toNoteVersionRow(version: NoteVersion, device: DeviceInfo): NoteVersionUpload {
  return {
    id: version.id,
    note_id: version.noteId,
    title: version.title,
    content: version.content,
    saved_at: version.savedAt,
    created_at: version.createdAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export type RemoteNoteVersion = {
  version: NoteVersion
  meta: NonNullable<ReturnType<typeof readMeta>>
  device: ReturnType<typeof readDevice>
}

export function parseNoteVersionRow(value: unknown): RemoteNoteVersion | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.note_id) ||
    !isText(value.title) ||
    !isText(value.content) ||
    !isNumber(value.saved_at) ||
    !isNumber(value.created_at)
  ) {
    return null
  }
  const version: NoteVersion = {
    id: value.id,
    noteId: value.note_id,
    title: value.title,
    content: value.content,
    savedAt: value.saved_at,
    createdAt: value.created_at,
  }
  return { version, meta, device: readDevice(value) }
}

export function toNoteSubjectRow(link: NoteSubject, device: DeviceInfo): NoteSubjectUpload {
  return {
    id: link.noteId,
    subject_id: link.subjectId,
    updated_at: link.updatedAt,
    deleted_at: link.deletedAt,
    device_id: device.id,
    device_name: device.name,
  }
}

export type RemoteNoteSubject = {
  link: NoteSubject
  meta: NonNullable<ReturnType<typeof readMeta>>
  device: ReturnType<typeof readDevice>
}

export function parseNoteSubjectRow(value: unknown): RemoteNoteSubject | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.subject_id) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const link: NoteSubject = {
    noteId: value.id,
    subjectId: value.subject_id,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  return { link, meta, device: readDevice(value) }
}

export function parseScheduleRow(value: unknown): RemoteSchedule | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const schedule: Schedule = {
    id: value.id,
    name: value.name,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  return { schedule, meta, device: readDevice(value) }
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

export function parseScheduleSubjectRow(value: unknown): RemoteScheduleSubject | null {
  if (!isRow(value)) return null
  const meta = readMeta(value)
  if (
    meta === null ||
    !isText(value.id) ||
    !isText(value.schedule_id) ||
    !isText(value.name) ||
    !Array.isArray(value.days) ||
    !isTextOrNull(value.kind) ||
    !isTextOrNull(value.modality) ||
    !isNumberOrNull(value.start_minutes) ||
    !isNumberOrNull(value.end_minutes) ||
    !isText(value.room) ||
    !isText(value.teacher) ||
    !isText(value.color) ||
    !HEX_COLOR.test(value.color) ||
    !isNumber(value.created_at) ||
    !isNumber(value.updated_at) ||
    !isNumberOrNull(value.deleted_at)
  ) {
    return null
  }
  const days = value.days.filter((day): day is Weekday =>
    (WEEKDAYS as readonly unknown[]).includes(day),
  )
  // A row with a day that is not one of the week, none, or a repeat is not trusted.
  if (
    days.length === 0 ||
    days.length !== value.days.length ||
    new Set(days).size !== days.length
  ) {
    return null
  }
  if (value.kind !== null && value.kind !== 'class' && value.kind !== 'lab') return null
  if (value.modality !== null && value.modality !== 'in-person' && value.modality !== 'virtual') {
    return null
  }
  // The hours come as a pair, and the end is after the start.
  const start = value.start_minutes
  const end = value.end_minutes
  if ((start === null) !== (end === null)) return null
  if (
    start !== null &&
    end !== null &&
    (start < 0 || start >= 1440 || end <= start || end > 1440)
  ) {
    return null
  }
  const subject: ScheduleSubject = {
    id: value.id,
    scheduleId: value.schedule_id,
    name: value.name,
    days,
    kind: value.kind,
    modality: value.modality,
    startMinutes: start,
    endMinutes: end,
    room: value.room,
    teacher: value.teacher,
    color: value.color,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    deletedAt: value.deleted_at,
  }
  return { subject, meta, device: readDevice(value) }
}

export function parseIndexRow(value: unknown): IndexEntry | null {
  if (!isRow(value) || !isText(value.id)) return null
  const meta = readMeta(value)
  return meta === null ? null : { id: value.id, ...meta }
}

export function parsePurgeRow(value: unknown): RemotePurge | null {
  if (!isRow(value) || !isText(value.id) || !isNumber(value.change_seq)) return null
  return { id: value.id, changeSeq: value.change_seq }
}
