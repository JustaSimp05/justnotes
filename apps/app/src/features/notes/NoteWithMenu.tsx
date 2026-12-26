import { AttachmentList } from '../attachments/AttachmentList'
import type { AttachmentLabels } from '../attachments/AttachmentList'
import { useState } from 'react'
import type { MenuItem } from '../../components/ui/ContextMenu'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import type { EditorToolbarLabels } from '../editor/EditorToolbar'
import type { MathLabels } from '../editor/RichTextEditor'
import { useExportNote } from '../export/useExportNote'
import type { ExportNoteLabels } from '../export/ExportNoteButton'
import { useExportPdf } from '../export/useExportPdf'
import type { ExportPdfLabels } from '../export/ExportPdfButton'
import { HistoryDialog } from '../history/HistoryDialog'
import type { HistoryLabels } from '../history/HistoryDialog'
import type { SubjectLinkLabels } from '../noteSubjects/SubjectLinkDialog'
import type { NoteTagResult } from '../tags/operations'
import { NoteTags } from '../tags/NoteTags'
import type { TagLabels } from '../tags/NoteTags'
import type { Tag } from '../tags/types'
import { NoteEditor } from './NoteEditor'
import type { Note, NoteInput } from './types'

export type NoteWithMenuLabels = {
  title: string
  content: string
  editorToolbar: EditorToolbarLabels
  editorMath: MathLabels
  // The button next to the title, and the text of the delete option.
  noteOptions: string
  subjectLink: SubjectLinkLabels
  deleteNote: string
  share: string
  history: HistoryLabels
  attachments: AttachmentLabels
  tags: TagLabels
  colorPicker: ColorPickerLabels
  exportMarkdown: ExportNoteLabels
  exportPdf: ExportPdfLabels
}

export type NoteWithMenuProps = {
  note: Note
  labels: NoteWithMenuLabels
  onChange: (changes: Required<NoteInput>) => void
  onDelete: () => void
  // Opens the window to choose the subject of the note.
  onLinkSubject: () => void
  // Sends the note to another app. Without it there is no option to.
  onShare?: () => void
  tags: readonly Tag[]
  recentColors: readonly string[]
  onAddTag: (name: string) => Promise<NoteTagResult>
  onRemoveTag: (tagId: string) => void
  onChooseTagColor: (tagId: string, hex: string) => void
  conflictNotice?: string
  resolveLabel?: string
  onResolve?: () => void
}

// The open note with all its options in one menu next to the title (add a tag, export, delete), so
// the screen is left to the text. Use key={note.id} so each note starts with a fresh editor.
export function NoteWithMenu({
  note,
  labels,
  onChange,
  onDelete,
  onLinkSubject,
  onShare,
  tags,
  recentColors,
  onAddTag,
  onRemoveTag,
  onChooseTagColor,
  conflictNotice,
  resolveLabel,
  onResolve,
}: NoteWithMenuProps) {
  const [addingTag, setAddingTag] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  // Going back to a version starts the editor over, once the note has arrived as it was put back:
  // the text it gets may be one the editor wrote itself, which it would not take as news.
  const [restoredAt, setRestoredAt] = useState<number | null>(null)
  const [round, setRound] = useState(0)
  if (restoredAt !== null && note.updatedAt >= restoredAt) {
    setRestoredAt(null)
    setRound(round + 1)
  }
  const markdown = useExportNote(note.id, labels.exportMarkdown)
  const pdf = useExportPdf(note.id, labels.exportPdf)

  const menuItems: MenuItem[] = [
    { id: 'tag', label: labels.tags.add, onSelect: () => setAddingTag(true) },
    { id: 'subject', label: labels.subjectLink.menu, onSelect: onLinkSubject },
    { id: 'history', label: labels.history.menu, onSelect: () => setHistoryOpen(true) },
    ...(onShare ? [{ id: 'share', label: labels.share, onSelect: onShare }] : []),
    {
      id: 'export-markdown',
      label: labels.exportMarkdown.button,
      disabled: markdown.working,
      onSelect: () => markdown.run(),
    },
    {
      id: 'export-pdf',
      label: labels.exportPdf.button,
      disabled: pdf.working,
      onSelect: () => pdf.run(),
    },
    {
      id: 'delete',
      label: labels.deleteNote,
      danger: true,
      separatorBefore: true,
      onSelect: onDelete,
    },
  ]

  return (
    <>
      <NoteEditor
        key={round}
        note={note}
        onChange={onChange}
        titleLabel={labels.title}
        contentLabel={labels.content}
        toolbarLabels={labels.editorToolbar}
        mathLabels={labels.editorMath}
        menuLabel={labels.noteOptions}
        menuItems={menuItems}
        status={
          <>
            {markdown.status}
            {pdf.status}
          </>
        }
        conflictNotice={conflictNotice}
        resolveLabel={resolveLabel}
        onResolve={onResolve}
        attachments={<AttachmentList noteId={note.id} labels={labels.attachments} />}
        tags={
          <NoteTags
            tagIds={note.tagIds}
            tags={tags}
            labels={labels.tags}
            pickerLabels={labels.colorPicker}
            recentColors={recentColors}
            onAdd={onAddTag}
            onRemove={onRemoveTag}
            onChooseColor={onChooseTagColor}
            adding={addingTag}
            onAddingChange={setAddingTag}
          />
        }
      />
      {historyOpen ? (
        <HistoryDialog
          noteId={note.id}
          labels={labels.history}
          onClose={() => setHistoryOpen(false)}
          onRestored={setRestoredAt}
        />
      ) : null}
    </>
  )
}
