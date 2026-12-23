import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useBackAction } from '../../components/back/useBackAction'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { findState, replaceAllMatches, replaceMatch, searchNote, stepMatch } from './findExtension'

export type FindLabels = {
  // The button of the toolbar, and the name of the bar.
  button: string
  query: string
  replacement: string
  previous: string
  next: string
  replace: string
  replaceAll: string
  close: string
  none: string
  count: (current: number, total: number) => string
}

export function FindBar({
  editor,
  labels,
  onClose,
}: {
  editor: Editor
  labels: FindLabels
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const found = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const state = findState(current.state)
      return { total: state.matches.length, index: state.index }
    },
  })

  useBackAction(true, onClose)

  // Nothing stays painted once the bar is closed.
  useEffect(
    () => () => {
      if (!editor.isDestroyed) searchNote(editor, '')
    },
    [editor],
  )

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault()
      stepMatch(editor, event.shiftKey ? -1 : 1)
    }
  }

  const none = found.total === 0

  return (
    <div
      role="search"
      aria-label={labels.button}
      onKeyDown={handleKeyDown}
      className="flex shrink-0 flex-col gap-1.5 border-b border-line p-1.5 text-sm"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="min-w-40 flex-1">
          <TextField
            label={labels.query}
            hideLabel
            placeholder={labels.query}
            autoFocus
            dir="auto"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              searchNote(editor, event.target.value)
            }}
          />
        </div>
        <span role="status" className="text-ink-muted">
          {query === '' ? '' : none ? labels.none : labels.count(found.index + 1, found.total)}
        </span>
        <Button variant="secondary" disabled={none} onClick={() => stepMatch(editor, -1)}>
          {labels.previous}
        </Button>
        <Button variant="secondary" disabled={none} onClick={() => stepMatch(editor, 1)}>
          {labels.next}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          {labels.close}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="min-w-40 flex-1">
          <TextField
            label={labels.replacement}
            hideLabel
            placeholder={labels.replacement}
            dir="auto"
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
          />
        </div>
        <Button
          variant="secondary"
          disabled={none}
          onClick={() => replaceMatch(editor, replacement)}
        >
          {labels.replace}
        </Button>
        <Button
          variant="secondary"
          disabled={none}
          onClick={() => replaceAllMatches(editor, replacement)}
        >
          {labels.replaceAll}
        </Button>
      </div>
    </div>
  )
}
