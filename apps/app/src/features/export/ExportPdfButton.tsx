import { Button } from '../../components/ui/Button'
import { printOnThisDevice } from './printDevice'
import type { printHtml } from './printPage'
import { useExportPdf } from './useExportPdf'

export type ExportPdfLabels = {
  button: string
  // What the button says when it is pointed at: the print window opens and the PDF is saved there.
  hint: string
  working: string
  failed: string
}

// Opens the print window of the system with the note, where it can be saved as a PDF. Use
// key={noteId} so each note starts without the message of the last one.
export function ExportPdfButton({
  noteId,
  labels,
  print = printOnThisDevice,
}: {
  noteId: string
  labels: ExportPdfLabels
  // How the page is printed. By default, the print window of the system.
  print?: typeof printHtml
}) {
  const { run, working, status } = useExportPdf(noteId, labels, print)
  return (
    <>
      {status}
      <Button variant="secondary" title={labels.hint} onClick={() => run()} disabled={working}>
        {labels.button}
      </Button>
    </>
  )
}
