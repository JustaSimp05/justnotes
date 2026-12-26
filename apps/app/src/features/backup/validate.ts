import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Pin } from '../pins/types'
import type { Schedule, ScheduleSubject, Weekday } from '../schedules/types'
import { WEEKDAYS } from '../schedules/types'
import type { Tag } from '../tags/types'
import { BackupError } from './types'

// Everything that comes from a file is checked before it is used, and only the fields the app
// knows are kept: a backup is data from outside, so it can be broken or made by hand.

type Raw = Record<string, unknown>

function fail(what: string): never {
  throw new BackupError('corrupt', `The backup is broken: ${what}`)
}

export function asRecord(value: unknown, what: string): Raw {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(what)
  return value as Raw
}

export function asArray(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) fail(what)
  return value
}

function text(raw: Raw, key: string, what: string): string {
  const value = raw[key]
  if (typeof value !== 'string') fail(`${what}.${key}`)
  return value
}

function time(raw: Raw, key: string, what: string): number {
  const value = raw[key]
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(`${what}.${key}`)
  return value
}

// Any number that is not infinite: the rank of a pin can have decimals and be below zero.
function finite(raw: Raw, key: string, what: string): number {
  const value = raw[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${what}.${key}`)
  return value
}

function nullableTime(raw: Raw, key: string, what: string): number | null {
  return raw[key] === null ? null : time(raw, key, what)
}

// The ids are used as names of files inside the zip, so they must be plain.
const ID = /^[A-Za-z0-9_-]{1,64}$/

export function id(raw: Raw, key: string, what: string): string {
  const value = text(raw, key, what)
  if (!ID.test(value)) fail(`${what}.${key}`)
  return value
}

function nullableId(raw: Raw, key: string, what: string): string | null {
  return raw[key] === null ? null : id(raw, key, what)
}

export function readNote(value: unknown): Note {
  const raw = asRecord(value, 'a note')
  const tagIds = asArray(raw.tagIds ?? [], 'note.tagIds').map((tagId) => {
    if (typeof tagId !== 'string' || !ID.test(tagId)) fail('note.tagIds')
    return tagId
  })
  return {
    id: id(raw, 'id', 'note'),
    title: text(raw, 'title', 'note'),
    content: text(raw, 'content', 'note'),
    folderId: nullableId(raw, 'folderId', 'note'),
    tagIds,
    createdAt: time(raw, 'createdAt', 'note'),
    updatedAt: time(raw, 'updatedAt', 'note'),
    deletedAt: nullableTime(raw, 'deletedAt', 'note'),
  }
}

export function readFolder(value: unknown): Folder {
  const raw = asRecord(value, 'a folder')
  const folder: Folder = {
    id: id(raw, 'id', 'folder'),
    name: text(raw, 'name', 'folder'),
    parentId: nullableId(raw, 'parentId', 'folder'),
    createdAt: time(raw, 'createdAt', 'folder'),
    updatedAt: time(raw, 'updatedAt', 'folder'),
    deletedAt: nullableTime(raw, 'deletedAt', 'folder'),
  }
  if (raw.color !== undefined) folder.color = text(raw, 'color', 'folder')
  return folder
}

export function readTag(value: unknown): Tag {
  const raw = asRecord(value, 'a tag')
  const tag: Tag = {
    id: id(raw, 'id', 'tag'),
    name: text(raw, 'name', 'tag'),
    createdAt: time(raw, 'createdAt', 'tag'),
    updatedAt: time(raw, 'updatedAt', 'tag'),
    deletedAt: nullableTime(raw, 'deletedAt', 'tag'),
  }
  if (raw.color !== undefined) tag.color = text(raw, 'color', 'tag')
  return tag
}

export function readPin(value: unknown): Pin {
  const raw = asRecord(value, 'a pin')
  return {
    noteId: id(raw, 'noteId', 'pin'),
    rank: finite(raw, 'rank', 'pin'),
    updatedAt: time(raw, 'updatedAt', 'pin'),
    deletedAt: nullableTime(raw, 'deletedAt', 'pin'),
  }
}

export function readNoteSubject(value: unknown): NoteSubject {
  const raw = asRecord(value, 'the subject of a note')
  return {
    noteId: id(raw, 'noteId', 'subject of a note'),
    subjectId: id(raw, 'subjectId', 'subject of a note'),
    updatedAt: time(raw, 'updatedAt', 'subject of a note'),
    deletedAt: nullableTime(raw, 'deletedAt', 'subject of a note'),
  }
}

export function readSchedule(value: unknown): Schedule {
  const raw = asRecord(value, 'a schedule')
  return {
    id: id(raw, 'id', 'schedule'),
    name: text(raw, 'name', 'schedule'),
    createdAt: time(raw, 'createdAt', 'schedule'),
    updatedAt: time(raw, 'updatedAt', 'schedule'),
    deletedAt: nullableTime(raw, 'deletedAt', 'schedule'),
  }
}

// The color of a block is used as a style, so only a plain hex is accepted.
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

function oneOf<T extends string>(
  raw: Raw,
  key: string,
  what: string,
  options: readonly T[],
): T | null {
  const value = raw[key]
  if (value === null) return null
  if (typeof value !== 'string' || !(options as readonly string[]).includes(value)) {
    fail(`${what}.${key}`)
  }
  return value as T
}

function minutes(raw: Raw, key: string, what: string, max: number): number | null {
  const value = raw[key]
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) {
    fail(`${what}.${key}`)
  }
  return value
}

export function readScheduleSubject(value: unknown): ScheduleSubject {
  const raw = asRecord(value, 'a subject')
  const days = asArray(raw.days, 'subject.days').map((day) => {
    if (typeof day !== 'number' || !(WEEKDAYS as readonly number[]).includes(day)) {
      fail('subject.days')
    }
    return day as Weekday
  })
  if (days.length === 0 || new Set(days).size !== days.length) fail('subject.days')
  const startMinutes = minutes(raw, 'startMinutes', 'subject', 24 * 60 - 1)
  const endMinutes = minutes(raw, 'endMinutes', 'subject', 24 * 60)
  // The hours come as a pair, and the end is after the start.
  if ((startMinutes === null) !== (endMinutes === null)) fail('subject.startMinutes')
  if (startMinutes !== null && endMinutes !== null && endMinutes <= startMinutes) {
    fail('subject.endMinutes')
  }
  const color = text(raw, 'color', 'subject')
  if (!HEX_COLOR.test(color)) fail('subject.color')
  return {
    id: id(raw, 'id', 'subject'),
    scheduleId: id(raw, 'scheduleId', 'subject'),
    name: text(raw, 'name', 'subject'),
    days,
    kind: oneOf(raw, 'kind', 'subject', ['class', 'lab'] as const),
    modality: oneOf(raw, 'modality', 'subject', ['in-person', 'virtual'] as const),
    startMinutes,
    endMinutes,
    room: text(raw, 'room', 'subject'),
    teacher: text(raw, 'teacher', 'subject'),
    color,
    createdAt: time(raw, 'createdAt', 'subject'),
    updatedAt: time(raw, 'updatedAt', 'subject'),
    deletedAt: nullableTime(raw, 'deletedAt', 'subject'),
  }
}

export function readAttachmentMeta(value: unknown) {
  const raw = asRecord(value, 'an attached file')
  return {
    id: id(raw, 'id', 'attached file'),
    noteId: id(raw, 'noteId', 'attached file'),
    name: text(raw, 'name', 'attached file'),
    mimeType: text(raw, 'mimeType', 'attached file'),
    size: time(raw, 'size', 'attached file'),
    createdAt: time(raw, 'createdAt', 'attached file'),
    updatedAt: time(raw, 'updatedAt', 'attached file'),
    deletedAt: nullableTime(raw, 'deletedAt', 'attached file'),
  }
}

export type ImageMeta = {
  id: string
  noteId: string
  mimeType: string
  width: number
  height: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export function readImageMeta(value: unknown): ImageMeta {
  const raw = asRecord(value, 'a picture')
  const width = time(raw, 'width', 'picture')
  const height = time(raw, 'height', 'picture')
  return {
    id: id(raw, 'id', 'picture'),
    noteId: id(raw, 'noteId', 'picture'),
    mimeType: text(raw, 'mimeType', 'picture'),
    width,
    height,
    createdAt: time(raw, 'createdAt', 'picture'),
    updatedAt: time(raw, 'updatedAt', 'picture'),
    deletedAt: nullableTime(raw, 'deletedAt', 'picture'),
  }
}
