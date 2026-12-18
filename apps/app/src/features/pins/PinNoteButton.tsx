import { Button } from '../../components/ui/Button'
import { pinNote, unpinNote } from './operations'
import { useIsPinned } from './usePins'

export type PinNoteLabels = { pin: string; unpin: string }

// Pins the note of the editor, or takes the pin off. It shows nothing while it is not known if the
// note is pinned, so the text does not jump.
export function PinNoteButton({ noteId, labels }: { noteId: string; labels: PinNoteLabels }) {
  const pinned = useIsPinned(noteId)
  if (pinned === undefined) return null
  return (
    <Button
      variant="secondary"
      aria-pressed={pinned}
      onClick={() => void (pinned ? unpinNote(noteId) : pinNote(noteId))}
    >
      {pinned ? labels.unpin : labels.pin}
    </Button>
  )
}
