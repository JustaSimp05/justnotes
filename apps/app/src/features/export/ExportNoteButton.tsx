import { Button } from '../../components/ui/Button'
import type { SaveBackupFile } from '../backup/files'
import { useExportNote } from './useExportNote'

export type ExportNoteLabels = {
  button: string
  working: string
  done: string
  failed: string
}

// Saves the note of the editor as a markdown file (or a zip when it has pictures). Choosing not
// to save says nothing. Use key={noteId} so each note starts without the message of the last one.
export function ExportNoteButton({
  noteId,
  labels,
  save,
}: {
  noteId: string
  labels: ExportNoteLabels
  // Where the file goes. By default, the file chooser of the system.
  save?: SaveBackupFile
}) {
  const { run, working, status } = useExportNote(noteId, labels, save)
  return (
    <>
      {status}
      <Button variant="secondary" onClick={() => run()} disabled={working}>
        {labels.button}
      </Button>
    </>
  )
}
