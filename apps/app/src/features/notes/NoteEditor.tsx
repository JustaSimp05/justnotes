import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { TextField } from '../../components/ui/TextField'
import { createEchoTracker } from '../editor/echoTracker'
import type { EditorToolbarLabels } from '../editor/EditorToolbar'
import type { MathLabels } from '../editor/RichTextEditor'
import { RichTextEditor } from '../editor/RichTextEditor'
import type { Note, NoteInput } from './types'

export type NoteEditorProps = {
  note: Note
  onChange: (changes: Required<NoteInput>) => void
  titleLabel: string
  contentLabel: string
  toolbarLabels: EditorToolbarLabels
  mathLabels: MathLabels
  // The options of the note (tags, export, delete…), in the menu next to the title.
  menuLabel: string
  menuItems: MenuItem[]
  // What has to be told about those options (for example that an export is being prepared).
  status?: ReactNode
  // Shown when this note was changed on two devices and waits for the user to decide.
  conflictNotice?: string
  // Opens the window that resolves it; it comes with the notice.
  resolveLabel?: string
  onResolve?: () => void
  // The tags of the note, shown under the title.
  tags?: ReactNode
  // The files of the note, shown under its text.
  attachments?: ReactNode
}

// The editor keeps its own copy of the text while the user types.
// Use key={note.id} so a different note starts with a fresh editor.
export function NoteEditor({
  note,
  onChange,
  titleLabel,
  contentLabel,
  toolbarLabels,
  mathLabels,
  menuLabel,
  menuItems,
  status,
  conflictNotice,
  resolveLabel,
  onResolve,
  tags,
  attachments,
}: NoteEditorProps) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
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
    <div className="mx-auto flex h-full w-full max-w-[var(--editor-max-width)] flex-col gap-2 md:gap-4">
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
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            label={titleLabel}
            hideLabel
            value={title}
            onChange={(event) => handleTitleChange(event.target.value)}
          />
        </div>
        <button
          type="button"
          aria-label={menuLabel}
          title={menuLabel}
          aria-haspopup="menu"
          aria-expanded={menu !== null}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setMenu({ x: rect.right, y: rect.bottom + 4 })
          }}
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-raised text-lg text-ink hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </div>
      {status}
      {tags}
      <RichTextEditor
        content={note.content}
        onChange={handleContentChange}
        label={contentLabel}
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
        noteId={note.id}
      />
      {attachments}
      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuItems}
        label={menuLabel}
        onClose={() => setMenu(null)}
      />
    </div>
  )
}
