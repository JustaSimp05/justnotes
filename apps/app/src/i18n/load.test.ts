import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LABELS } from './index'
import { LANGUAGE_CODES } from './languages'
import { loadedLabels, loadLabels } from './load'
import { useLabels } from './useLabels'

describe('loading the texts of a language', () => {
  it('has Spanish from the start and the others only once they are asked for', async () => {
    expect(loadedLabels('es')).toBe(LABELS.es)
    expect(loadedLabels('ja')).toBeUndefined()
    await loadLabels('ja')
    expect(loadedLabels('ja')).toBe(LABELS.ja)
  })

  it('reads the texts of every language of the app', async () => {
    for (const code of LANGUAGE_CODES) expect(await loadLabels(code)).toBe(LABELS[code])
  })
})

describe('useLabels', () => {
  it('keeps the texts on the screen until the ones of the new language are read', async () => {
    const { result, rerender } = renderHook(({ code }) => useLabels(code), {
      initialProps: { code: 'es' as const },
    })
    expect(result.current).toBe(LABELS.es)
    rerender({ code: 'fr' as never })
    await waitFor(() => expect(result.current).toBe(LABELS.fr))
  })
})
