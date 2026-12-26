import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { getNote } from '../notes/storage'
import { noteToShareText } from './shareText'

async function shareNote(noteId: string) {
  const note = await getNote(noteId)
  if (!note || note.deletedAt !== null) return
  const text = noteToShareText(note)
  if (text === '') return
  try {
    await Share.share({ title: note.title.trim() || undefined, text })
  } catch {
    // Closing the list of apps without picking one ends here too: there is nothing to report.
  }
}

// Sends a note to another app. Only Android has it: elsewhere this is undefined, and there is no
// option to share.
export function useShareNote(): ((noteId: string) => void) | undefined {
  if (Capacitor.getPlatform() !== 'android') return undefined
  return (noteId) => void shareNote(noteId)
}
