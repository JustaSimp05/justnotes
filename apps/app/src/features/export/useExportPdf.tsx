import { useState } from 'react'
import type { ReactNode } from 'react'
import { getImage } from '../images/storage'
import { getNote } from '../notes/storage'
import type { ExportPdfLabels } from './ExportPdfButton'
import { noteToPrintableHtml } from './printableNote'
import { printOnThisDevice } from './printDevice'
import type { printHtml } from './printPage'

type Step = 'idle' | 'working' | 'failed'

// The export of a note to a PDF, apart from the button that starts it, so a menu can start it too.
export function useExportPdf(
  noteId: string | null,
  labels: ExportPdfLabels,
  print: typeof printHtml = printOnThisDevice,
): { run: (id?: string) => void; working: boolean; status: ReactNode } {
  const [step, setStep] = useState<Step>('idle')

  async function handleExport(id: string | null) {
    setStep('working')
    try {
      const note = id === null ? undefined : await getNote(id)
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

  return {
    run: (id) => void handleExport(id ?? noteId),
    working: step === 'working',
    status:
      step === 'working' ? (
        <span role="status" className="text-sm text-ink-muted">
          {labels.working}
        </span>
      ) : step === 'failed' ? (
        <span role="alert" className="text-sm text-accent">
          {labels.failed}
        </span>
      ) : null,
  }
}
