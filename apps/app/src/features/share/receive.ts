import { plainTextToDocument, serializeContent } from '../editor/content'
import { addImageFromFile } from '../images/operations'
import type { ImageDecoder } from '../images/prepare'
import { addNote, editNote } from '../notes/operations'

// One thing another app shared, as the Android code gives it.
export type SharedContent = {
  text: string
  subject: string
  images: { data: string; type: string }[]
  // How many files could not be read.
  failed: number
}

function toBlob({ data, type }: { data: string; type: string }): Blob {
  const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0))
  return new Blob([bytes], { type })
}

// Makes a new note with what was shared: the text first, then the pictures. Gives no note when
// there was nothing to put in it.
export async function createSharedNote(
  shared: SharedContent,
  decode?: ImageDecoder,
): Promise<{ noteId: string | null; failed: number }> {
  const title = shared.subject.trim()
  const text = shared.text.trim()
  let failed = shared.failed
  if (title === '' && text === '' && shared.images.length === 0) return { noteId: null, failed }

  const note = await addNote({ title })
  const blocks = text === '' ? [] : (plainTextToDocument(text).content ?? [])
  let pictures = 0
  for (const image of shared.images) {
    try {
      const stored = await addImageFromFile(note.id, toBlob(image), decode)
      blocks.push({ type: 'image', attrs: { imageId: stored.id } })
      pictures += 1
    } catch {
      failed += 1
    }
  }
  // A line after the last picture, so there is somewhere to keep writing.
  if (pictures > 0) blocks.push({ type: 'paragraph' })
  if (blocks.length > 0) {
    await editNote(note.id, { content: serializeContent({ type: 'doc', content: blocks }) })
  }
  return { noteId: note.id, failed }
}
