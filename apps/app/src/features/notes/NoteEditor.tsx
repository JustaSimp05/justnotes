import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import type { EditorToolbarLabels } from '../editor/EditorToolbar'
import type { MathLabels } from '../editor/RichTextEditor'
import { RichTextEditor } from '../editor/RichTextEditor'
import type { Note, NoteInput } from './types'

export type NoteEditorProps = {
  note: Note
  onChange: (changes: Required<NoteInput>) => void
  onDelete: () => void
  titleLabel: string
  contentLabel: string
  toolbarLabels: EditorToolbarLabels
  mathLabels: MathLabels
  deleteLabel: string
  // Shown when this note was changed on two devices and waits for the user to decide.
  conflictNotice?: string
  // Opens the window that resolves it; it comes with the notice.
  resolveLabel?: string
  onResolve?: () => void
}

// The editor keeps its own copy of the text while the user types.
// Use key={note.id} so a different note starts with a fresh editor.
export function NoteEditor({
  note,
  onChange,
  onDelete,
  titleLabel,
  contentLabel,
  toolbarLabels,
  mathLabels,
  deleteLabel,
  conflictNotice,
  resolveLabel,
  onResolve,
}: NoteEditorProps) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)

  function handleTitleChange(value: string) {
    setTitle(value)
    onChange({ title: value, content })
  }

  function handleContentChange(value: string) {
    setContent(value)
    onChange({ title, content: value })
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-[var(--editor-max-width)] flex-col gap-4">
      {conflictNotice ? (
        <p
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-conflict bg-conflict-soft px-3 py-2 text-sm"
        >
          <span>{conflictNotice}</span>
          {onResolve && resolveLabel ? (
            <Button variant="secondary" onClick={onResolve}>
              {resolveLabel}
            </Button>
          ) : null}
        </p>
      ) : null}
      <TextField
        label={titleLabel}
        value={title}
        onChange={(event) => handleTitleChange(event.target.value)}
      />
      <RichTextEditor
        content={note.content}
        onChange={handleContentChange}
        label={contentLabel}
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
        noteId={note.id}
      />
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onDelete}>
          {deleteLabel}
        </Button>
      </div>
    </div>
  )
}
