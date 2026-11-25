import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import type { Note, NoteInput } from './types'

export type NoteEditorProps = {
  note: Note
  onChange: (changes: Required<NoteInput>) => void
  onDelete: () => void
  titleLabel: string
  contentLabel: string
  deleteLabel: string
}

// The editor keeps its own copy of the text while the user types.
// Use key={note.id} so a different note starts with a fresh editor.
export function NoteEditor({
  note,
  onChange,
  onDelete,
  titleLabel,
  contentLabel,
  deleteLabel,
}: NoteEditorProps) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  const contentId = useId()

  function handleTitleChange(value: string) {
    setTitle(value)
    onChange({ title: value, content })
  }

  function handleContentChange(value: string) {
    setContent(value)
    onChange({ title, content: value })
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <TextField
        label={titleLabel}
        value={title}
        onChange={(event) => handleTitleChange(event.target.value)}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-1.5">
        <label htmlFor={contentId} className="text-sm font-medium text-ink">
          {contentLabel}
        </label>
        <textarea
          id={contentId}
          value={content}
          onChange={(event) => handleContentChange(event.target.value)}
          className="min-h-48 flex-1 resize-none rounded-lg border border-line bg-surface-raised p-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
      </div>
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onDelete}>
          {deleteLabel}
        </Button>
      </div>
    </div>
  )
}
