import { Capacitor } from '@capacitor/core'
import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { importFiles } from './operations'

export type ImportLabels = {
  importFiles: string
  // Says which files could not be imported.
  importFailed: (files: string) => string
}

// Makes notes of the .md and .txt files the user picks.
export function ImportButton({
  folderId,
  labels,
  onImported,
}: {
  folderId: string | null
  labels: ImportLabels
  onImported: (noteId: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [failed, setFailed] = useState<string[]>([])

  async function handleFiles(files: File[]) {
    const result = await importFiles(files, folderId)
    setFailed(result.failed)
    const last = result.noteIds.at(-1)
    if (last !== undefined) onImported(last)
  }

  return (
    <>
      <Button variant="secondary" onClick={() => input.current?.click()}>
        {labels.importFiles}
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        // The picker of Android does not know these endings and would not let the files be chosen.
        accept={Capacitor.getPlatform() === 'android' ? undefined : '.md,.markdown,.txt'}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          // So the same file can be picked again.
          event.target.value = ''
          void handleFiles(files)
        }}
      />
      {failed.length > 0 ? (
        <p role="alert" className="px-1 text-sm text-accent">
          {labels.importFailed(failed.join(', '))}
        </p>
      ) : null}
    </>
  )
}
