import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { useMemo } from 'react'
import { countText } from './wordCount'

// How long the note is, under its text. It follows what is typed.
export function WordCountLine({
  editor,
  label,
}: {
  editor: Editor
  label: (words: number, characters: number) => string
}) {
  // The document only changes when the text does, so moving the cursor does not count again.
  const doc = useEditorState({ editor, selector: ({ editor }) => editor.state.doc })
  const { words, characters } = useMemo(
    () => countText(doc.textBetween(0, doc.content.size, '\n', ' ')),
    [doc],
  )
  return (
    <p className="shrink-0 px-3 py-1 text-end text-xs text-ink-muted">{label(words, characters)}</p>
  )
}
