import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { createEchoTracker } from '../editor/echoTracker'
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
  // The tags of the note, shown under the title.
  tags?: ReactNode
  // Buttons for the note, shown before the delete button (for example to export it).
  actions?: ReactNode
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
  tags,
  actions,
}: NoteEditorProps) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  // A note that arrives with something the fields did not write was changed on another device:
  // the fields follow it, so the next edit does not bring back the old text and overwrite it.
  const [titleEchoes] = useState(() => createEchoTracker(note.title))
  const [contentEchoes] = useState(() => createEchoTracker(note.content))
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a change that came from outside
    if (titleEchoes.isExternal(note.title)) setTitle(note.title)
  }, [note.title, titleEchoes])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a change that came from outside
    if (contentEchoes.isExternal(note.content)) setContent(note.content)
  }, [note.content, contentEchoes])

  function handleTitleChange(value: string) {
    setTitle(value)
    titleEchoes.wrote(value)
    onChange({ title: value, content })
  }

  function handleContentChange(value: string) {
    setContent(value)
    contentEchoes.wrote(value)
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
      {tags}
      <RichTextEditor
        content={note.content}
        onChange={handleContentChange}
        label={contentLabel}
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
        noteId={note.id}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {actions}
        <Button variant="secondary" onClick={onDelete}>
          {deleteLabel}
        </Button>
      </div>
    </div>
  )
}
