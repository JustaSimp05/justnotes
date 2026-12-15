import { TaskItem, TaskList } from '@tiptap/extension-list'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useId, useState } from 'react'
import { parseContent, serializeContent } from './content'
import { EditorToolbar } from './EditorToolbar'
import type { EditorToolbarLabels } from './EditorToolbar'

export type RichTextEditorProps = {
  // Stored note content: editor JSON, or plain text from older notes.
  content: string
  // Called with the new stored content every time the user changes the document.
  onChange: (content: string) => void
  label: string
  toolbarLabels: EditorToolbarLabels
}

// The editor keeps its own document while the user types.
// Use key={note.id} so a different note starts with a fresh editor.
export function RichTextEditor({ content, onChange, label, toolbarLabels }: RichTextEditorProps) {
  const labelId = useId()
  const [initialDocument] = useState(() => parseContent(content))

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: initialDocument,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        class: 'rich-text flex-1 p-3 text-base text-ink outline-none',
      },
    },
    onUpdate: ({ editor: updated }) => onChange(serializeContent(updated.getJSON())),
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <span id={labelId} className="text-sm font-medium text-ink">
        {label}
      </span>
      <div className="flex min-h-48 flex-1 flex-col overflow-y-auto rounded-lg border border-line bg-surface-raised focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
        <EditorToolbar editor={editor} labels={toolbarLabels} />
        <EditorContent editor={editor} className="flex flex-1 flex-col" />
      </div>
    </div>
  )
}
