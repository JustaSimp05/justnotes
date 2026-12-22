import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useFolderLocks } from '../lock/useFolderLocks'
import { RestorePointsSection } from '../restorePoints/RestorePointsSection'
import type { RestorePointsLabels } from '../restorePoints/RestorePointsSection'
import { makeSafetyPoint } from '../restorePoints/triggers'
import { useLanguage, useSetting } from '../settings/useSettings'
import { defaultBackupFiles } from './files'
import type { PickBackupFile, SaveBackupFile } from './files'
import type { ImportResult } from './operations'
import { exportBackupForLocks, importBackup, previewBackup } from './operations'
import type { MergeCounts } from './merge'
import { BackupError } from './types'
import type { BackupErrorCode } from './types'

export type BackupLabels = {
  title: string
  description: string
  exportTitle: string
  exportButton: string
  exporting: string
  // What was saved.
  exported: (counts: { notes: number; folders: number; tags: number; images: number }) => string
  // What stayed out because of the PIN of a folder.
  leftOut: (counts: { folders: number; notes: number }) => string
  importTitle: string
  importHint: string
  importButton: string
  working: string
  // The title of what the file would do, with the day it was made.
  previewTitle: (madeOn: string) => string
  kinds: {
    notes: string
    folders: string
    tags: string
    images: string
    pins: string
    noteSubjects: string
    schedules: string
    subjects: string
  }
  counts: (counts: MergeCounts) => string
  previewNothing: string
  previewSafe: string
  confirm: string
  cancel: string
  imported: string
  errors: Record<BackupErrorCode | 'unknown', string>
  // The restore points the app keeps on the device.
  restorePoints: RestorePointsLabels
}

type Step =
  | { name: 'idle' }
  | { name: 'working'; what: 'export' | 'import' }
  | { name: 'exported'; text: string }
  | { name: 'preview'; bytes: Uint8Array; result: ImportResult }
  | { name: 'imported' }
  | { name: 'failed'; code: BackupErrorCode | 'unknown' }

const KINDS = [
  'notes',
  'folders',
  'tags',
  'images',
  'pins',
  'noteSubjects',
  'schedules',
  'subjects',
] as const

function hasChanges(counts: MergeCounts): boolean {
  return counts.added + counts.updated > 0
}

// Makes a copy of everything in a file, and puts a copy back. Putting one back only adds or
// updates: it never deletes, and the user sees what it will do before it does it.
const defaultFiles = defaultBackupFiles()

export function BackupSection({
  labels,
  save = defaultFiles.save,
  pick = defaultFiles.pick,
  language = typeof navigator === 'undefined' ? 'en' : navigator.language,
}: {
  labels: BackupLabels
  save?: SaveBackupFile
  pick?: PickBackupFile
  language?: string
}) {
  const { snapshot } = useFolderLocks()
  const [restoreKeep] = useSetting('restorePointsKeep')
  const appLanguage = useLanguage()
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const busy = step.name === 'working'

  const fail = (error: unknown) =>
    setStep({ name: 'failed', code: error instanceof BackupError ? error.code : 'unknown' })

  const doExport = async () => {
    setStep({ name: 'working', what: 'export' })
    try {
      const result = await exportBackupForLocks(snapshot)
      // Not saving (the user closed the file chooser) is not an error: nothing to say.
      if (!(await save(result.fileName, result.bytes))) {
        setStep({ name: 'idle' })
        return
      }
      const hidden = result.leftOut.folders + result.leftOut.notes > 0
      setStep({
        name: 'exported',
        text: [labels.exported(result.counts), hidden ? labels.leftOut(result.leftOut) : '']
          .filter(Boolean)
          .join(' '),
      })
    } catch (error) {
      fail(error)
    }
  }

  const choose = async () => {
    setStep({ name: 'working', what: 'import' })
    try {
      const bytes = await pick()
      if (bytes === null) {
        setStep({ name: 'idle' })
        return
      }
      setStep({ name: 'preview', bytes, result: await previewBackup(bytes) })
    } catch (error) {
      fail(error)
    }
  }

  const confirm = async (bytes: Uint8Array) => {
    setStep({ name: 'working', what: 'import' })
    try {
      // A copy of what is on the device first, so an import can be undone.
      await makeSafetyPoint('before-import', snapshot, restoreKeep)
      await importBackup(bytes)
      setStep({ name: 'imported' })
    } catch (error) {
      fail(error)
    }
  }

  const madeOn = (time: number) =>
    new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(time))

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink-muted">{labels.description}</p>

      <section className="flex flex-col gap-3" aria-labelledby="backup-export">
        <h3 id="backup-export" className="text-sm font-semibold">
          {labels.exportTitle}
        </h3>
        <div>
          <Button variant="secondary" disabled={busy} onClick={() => void doExport()}>
            {labels.exportButton}
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="backup-import">
        <h3 id="backup-import" className="text-sm font-semibold">
          {labels.importTitle}
        </h3>
        <p className="text-sm text-ink-muted">{labels.importHint}</p>
        <div>
          <Button
            variant="secondary"
            disabled={busy || step.name === 'preview'}
            onClick={() => void choose()}
          >
            {labels.importButton}
          </Button>
        </div>
        {step.name === 'preview' ? (
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-raised p-4">
            <p className="text-sm font-medium">
              {labels.previewTitle(madeOn(step.result.info.createdAt))}
            </p>
            {KINDS.some((kind) => hasChanges(step.result.summary[kind])) ? (
              <ul className="flex flex-col gap-1 text-sm">
                {KINDS.map((kind) => (
                  <li key={kind} className="flex flex-wrap gap-x-2">
                    <span className="font-medium">{labels.kinds[kind]}</span>
                    <span className="text-ink-muted">
                      {labels.counts(step.result.summary[kind])}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{labels.previewNothing}</p>
            )}
            <p className="text-sm text-ink-muted">{labels.previewSafe}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!KINDS.some((kind) => hasChanges(step.result.summary[kind]))}
                onClick={() => void confirm(step.bytes)}
              >
                {labels.confirm}
              </Button>
              <Button variant="ghost" onClick={() => setStep({ name: 'idle' })}>
                {labels.cancel}
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <p
        role={step.name === 'failed' ? 'alert' : 'status'}
        className={`text-sm ${step.name === 'failed' ? 'text-accent' : 'text-ink-muted'}`}
      >
        {step.name === 'working'
          ? step.what === 'export'
            ? labels.exporting
            : labels.working
          : step.name === 'exported'
            ? step.text
            : step.name === 'imported'
              ? labels.imported
              : step.name === 'failed'
                ? labels.errors[step.code]
                : ''}
      </p>

      <RestorePointsSection labels={labels.restorePoints} language={language ?? appLanguage} />
    </div>
  )
}
