import { strToU8, zipSync } from 'fflate'
import type { Zippable } from 'fflate'
import { blobBytes } from '../backup/storage'
import { getImage } from '../images/storage'
import { getNote } from '../notes/storage'
import { exportFileBase, pictureExtension } from './fileName'
import { imageIdsOfContent, noteToMarkdown } from './markdown'

export type NoteExport = {
  fileName: string
  // The kind of file, to save it with: markdown, or a zip when the note has pictures.
  mimeType: string
  bytes: Uint8Array
  // How many pictures went into the zip.
  pictures: number
}

// Turns one note into a file to save. Without pictures it is a plain .md. With pictures it is a
// .zip with the .md and an images/ folder that the text points to, so it opens anywhere.
// It only reads. A note that does not exist (deleted for good meanwhile) gives null.
export async function exportNoteAsMarkdown(noteId: string): Promise<NoteExport | null> {
  const note = await getNote(noteId)
  if (note === undefined) return null
  const base = exportFileBase(note.title)

  // Only the pictures that still have their file and are not deleted are part of the export.
  const files: Zippable = {}
  const paths = new Map<string, string>()
  for (const id of imageIdsOfContent(note.content)) {
    const image = await getImage(id)
    if (image === undefined || image.deletedAt !== null || image.noteId !== note.id) continue
    const path = `images/${id}.${pictureExtension(image.mimeType)}`
    paths.set(id, path)
    // The pictures are already compressed, so they are stored as they are.
    files[path] = [await blobBytes(image.blob), { level: 0 }]
  }

  const markdown = noteToMarkdown(note, { imagePath: (id) => paths.get(id) ?? null })
  if (paths.size === 0) {
    return {
      fileName: `${base}.md`,
      mimeType: 'text/markdown',
      bytes: strToU8(markdown),
      pictures: 0,
    }
  }
  files[`${base}.md`] = strToU8(markdown)
  return {
    fileName: `${base}.zip`,
    mimeType: 'application/zip',
    bytes: zipSync(files),
    pictures: paths.size,
  }
}
