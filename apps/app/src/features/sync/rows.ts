import type { Folder } from '../folders/types'
import type { NoteImage } from '../images/types'
import type { Pin } from '../pins/types'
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

export function parsePurgeRow(value: unknown): RemotePurge | null {
  if (!isRow(value) || !isText(value.id) || !isNumber(value.change_seq)) return null
  return { id: value.id, changeSeq: value.change_seq }
}
