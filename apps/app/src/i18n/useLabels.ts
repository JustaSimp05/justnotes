import { useEffect, useState } from 'react'
import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import type { LanguageCode } from './languages'
import { FALLBACK_LABELS, loadedLabels, loadLabels } from './load'

// The texts of the language. While the ones of a language that was just chosen are being read, the
// ones shown before stay on the screen.
export function useLabels(code: LanguageCode): NotesScreenLabels {
  const ready = loadedLabels(code)
  const [shown, setShown] = useState<LanguageCode>(ready ? code : 'es')
  if (ready && shown !== code) setShown(code)

  useEffect(() => {
    if (loadedLabels(code)) return
    let cancelled = false
    loadLabels(code).then(
      () => {
        if (!cancelled) setShown(code)
      },
      // Nothing to do: the texts that are on the screen stay.
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [code])

  return ready ?? loadedLabels(shown) ?? FALLBACK_LABELS
}
