import { addNote } from '../notes/operations'
import { decodeText, fileToNote, isImportable } from './readFile'

// A bigger file would make the app slow, and it is hardly a note.
export const MAX_FILE_BYTES = 2 * 1024 * 1024

// Makes a new note of each file. The files are only read. Gives the notes made and the names of
// the files that could not be imported.
export async function importFiles(
  files: readonly File[],
  folderId: string | null,
): Promise<{ noteIds: string[]; failed: string[] }> {
  const noteIds: string[] = []
  const failed: string[] = []
  for (const file of files) {
    try {
      if (!isImportable(file.name) || file.size > MAX_FILE_BYTES) throw new Error('not accepted')
      const note = fileToNote(file.name, decodeText(await file.arrayBuffer()))
      noteIds.push((await addNote({ ...note, folderId })).id)
    } catch {
      failed.push(file.name)
    }
  }
  return { noteIds, failed }
}
