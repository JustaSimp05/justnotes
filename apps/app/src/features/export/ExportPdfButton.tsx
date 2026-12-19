import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { getImage } from '../images/storage'
import { getNote } from '../notes/storage'
import { noteToPrintableHtml } from './printableNote'
import { printOnThisDevice } from './printDevice'
import type { printHtml } from './printPage'

export type ExportPdfLabels = {
  button: string
  // What the button says when it is pointed at: the print window opens and the PDF is saved there.
  hint: string
  working: string
  failed: string
}

type Step = 'idle' | 'working' | 'failed'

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
  const [step, setStep] = useState<Step>('idle')

  async function handleExport() {
    setStep('working')
    try {
      const note = await getNote(noteId)
      if (note === undefined) {
        setStep('failed')
        return
      }
      const html = await noteToPrintableHtml(note, async (id) => {
        const image = await getImage(id)
        return image === undefined || image.deletedAt !== null ? null : image.blob
      })
      await print(html, {
        title: note.title.trim() === '' ? 'JustNotes' : note.title.trim(),
        lang: document.documentElement.lang || 'en',
        dir: document.documentElement.dir || 'ltr',
      })
      setStep('idle')
    } catch {
      setStep('failed')
    }
  }

  return (
    <>
      {step === 'working' ? (
        <span role="status" className="text-sm text-ink-muted">
          {labels.working}
        </span>
      ) : null}
      {step === 'failed' ? (
        <span role="alert" className="text-sm text-accent">
          {labels.failed}
        </span>
      ) : null}
      <Button
        variant="secondary"
        title={labels.hint}
        onClick={() => void handleExport()}
        disabled={step === 'working'}
      >
        {labels.button}
      </Button>
    </>
  )
}
