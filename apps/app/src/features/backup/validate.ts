import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { Pin } from '../pins/types'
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
