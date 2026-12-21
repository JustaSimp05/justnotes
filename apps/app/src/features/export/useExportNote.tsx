import { useState } from 'react'
import type { ReactNode } from 'react'
import { defaultBackupFiles } from '../backup/files'
import type { SaveBackupFile } from '../backup/files'
import type { ExportNoteLabels } from './ExportNoteButton'
import { exportNoteAsMarkdown } from './operations'

type Step = 'idle' | 'working' | 'done' | 'failed'

// The export of a note to a file, apart from the button that starts it, so a menu can start it
// too. `status` is what has to be told to the user, if anything.
export function useExportNote(
  noteId: string,
  labels: ExportNoteLabels,
  save?: SaveBackupFile,
): { run: () => void; working: boolean; status: ReactNode } {
  const [step, setStep] = useState<Step>('idle')

  async function handleExport() {
    setStep('working')
    try {
      const exported = await exportNoteAsMarkdown(noteId)
      if (exported === null) {
        setStep('failed')
        return
      }
      const saveFile = save ?? defaultBackupFiles().save
      const saved = await saveFile(exported.fileName, exported.bytes, exported.mimeType)
      setStep(saved ? 'done' : 'idle')
    } catch {
      setStep('failed')
    }
  }

  return {
    run: () => void handleExport(),
    working: step === 'working',
    status: stepMessage(step, labels),
  }
}

function stepMessage(step: Step, labels: ExportNoteLabels) {
  if (step === 'working') {
    return (
      <span role="status" className="text-sm text-ink-muted">
        {labels.working}
      </span>
    )
  }
  if (step === 'done') {
    return (
      <span role="status" className="text-sm text-ink-muted">
        {labels.done}
      </span>
    )
  }
  if (step === 'failed') {
    return (
      <span role="alert" className="text-sm text-accent">
        {labels.failed}
      </span>
    )
  }
  return null
}
