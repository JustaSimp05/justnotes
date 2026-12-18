import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { defaultBackupFiles } from '../backup/files'
import type { SaveBackupFile } from '../backup/files'
import { exportNoteAsMarkdown } from './operations'

export type ExportNoteLabels = {
  button: string
  working: string
  done: string
  failed: string
}

type Step = 'idle' | 'working' | 'done' | 'failed'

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

  return (
    <>
      {step === 'working' ? (
        <span role="status" className="text-sm text-ink-muted">
          {labels.working}
        </span>
      ) : null}
      {step === 'done' ? (
        <span role="status" className="text-sm text-ink-muted">
          {labels.done}
        </span>
      ) : null}
      {step === 'failed' ? (
        <span role="alert" className="text-sm text-accent">
          {labels.failed}
        </span>
      ) : null}
      <Button variant="secondary" onClick={() => void handleExport()} disabled={step === 'working'}>
        {labels.button}
      </Button>
    </>
  )
}
