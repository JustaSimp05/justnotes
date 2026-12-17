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
          className="rounded-lg border border-conflict bg-conflict-soft px-3 py-2 text-sm"
        >
          {conflictNotice}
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
