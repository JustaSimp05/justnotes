import { CodeLanguageBar } from './CodeLanguageBar'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor } from '@tiptap/react'
import 'katex/dist/katex.min.css'
import { useEffect, useId, useRef, useState } from 'react'
import { addRecentColor } from '../colors/recentColors'
import { ImageError } from '../images/prepare'
import { addImageFromFile } from '../images/operations'
import { useSetting } from '../settings/useSettings'
import { parseContent, serializeContent } from './content'
import { createContentExtensions } from './contentExtensions'
import { createEchoTracker } from './echoTracker'
import { EditorToolbar } from './EditorToolbar'
import { FindBar } from './FindBar'
import { WordCountLine } from './WordCountLine'
import { ScanTextDialog } from '../ocr/ScanTextDialog'
import { textToParagraphs } from '../ocr/textToParagraphs'
import { FindInNote } from './findExtension'
import { YouTubePlayers } from './videoExtension'
import { insertImage } from './imageActions'
import { ImagePaste } from './imagePasteExtension'
import { LinkDialog } from './LinkDialog'
import { applyLink, readLink, removeLink } from './linkActions'
import type { LinkEdit } from './linkActions'
import { LinkShortcut } from './linkShortcutExtension'
import { openLink } from './openLink'
import type { EditorToolbarLabels } from './EditorToolbar'
import { MathEditDialog } from './MathEditDialog'
import { insertMath } from './mathActions'
import type { MathKind } from './mathActions'
import { MathPaste } from './mathPasteExtension'
import { PlainEmphasis } from './plainEmphasis'
import { insertTable } from './tableActions'
import { applyBorders, currentBorders } from './tableBorders'
import { currentCellColor } from './cellStyle'
import { setCellValue } from './tableActions'
import { TableCellColorDialog } from './TableCellColorDialog'
import { TableBordersDialog } from './TableBordersDialog'
import { TableInsertDialog } from './TableInsertDialog'
import type { MathEditDialogLabels } from './MathEditDialog'
import type { MathMenuLabels } from './MathMenu'
import { handleShortcutKey, resolveShortcuts, sameShortcut, shortcutFromEvent } from './shortcuts'
import type { Editor } from '@tiptap/react'

// Everything the math button and the formula dialog write on the screen.
export type MathLabels = MathEditDialogLabels & { menu: MathMenuLabels }

export type RichTextEditorProps = {
  // Stored note content: editor JSON, or plain text from older notes.
  content: string
  // Called with the new stored content every time the user changes the document.
  onChange: (content: string) => void
  label: string
  toolbarLabels: EditorToolbarLabels
  mathLabels: MathLabels
  // The note being edited. The pictures added here belong to it. Without it there is no image
  // button.
  noteId?: string
}

// The formula in the dialog. With a position it is a formula of the document that is being
// edited. Without it, it is a new formula that will be inserted at the cursor.
type MathEdit = { kind: MathKind; pos: number | null; latex: string }

// The editor keeps its own document while the user types. When `content` changes to something
// the editor did not write (the note was changed on another device), the editor shows it too.
// Use key={note.id} so a different note starts with a fresh editor.
export function RichTextEditor({
  content,
  onChange,
  label,
  toolbarLabels,
  mathLabels,
  noteId,
}: RichTextEditorProps) {
  const labelId = useId()
  const [initialDocument] = useState(() => parseContent(content))
  // Tells the copies of what this editor wrote, which arrive late, from changes that really came
  // from outside.
  const [echoes] = useState(() => createEchoTracker(content))
  const [mathEdit, setMathEdit] = useState<MathEdit | null>(null)
  const [linkEdit, setLinkEdit] = useState<LinkEdit | null>(null)
  // The dialog that asks how big a new table is.
  const [tableDialog, setTableDialog] = useState(false)
  // The window where the lines of the table are chosen.
  const [bordersDialog, setBordersDialog] = useState(false)
  // The window where the color behind the text of the selected cells is chosen.
  const [cellColorDialog, setCellColorDialog] = useState(false)
  const [recentColors, setRecentColors] = useSetting('recentColors')
  // The bar that looks for words in the note.
  const [findOpen, setFindOpen] = useState(false)
  // The window that reads the text of a photo.
  const [scanOpen, setScanOpen] = useState(false)
  // What went wrong when a picture could not be added. It goes away with the next try.
  const [imageError, setImageError] = useState<string | null>(null)

  // The shortcuts the user changed in the settings. The key handler of the editor is made once,
  // so it reads the current ones from a ref.
  const [shortcutOverrides] = useSetting('shortcuts')
  const shortcuts = resolveShortcuts(shortcutOverrides)
  const shortcutsRef = useRef(shortcuts)
  const editorRef = useRef<Editor | null>(null)
  // The pictures pasted or dropped are added by a function that needs the editor, which is made
  // after the extensions. The extension reads it from here.
  const [pictureTarget] = useState<{ add: (files: File[]) => void }>(() => ({ add: () => {} }))
  useEffect(() => {
    shortcutsRef.current = shortcuts
  })

  const editor = useEditor({
    extensions: [
      ...createContentExtensions({
        imageLabels: toolbarLabels.image,
        resizableTables: true,
        onInlineMathClick: (node, pos) =>
          setMathEdit({ kind: 'inline', pos, latex: String(node.attrs.latex ?? '') }),
        onBlockMathClick: (node, pos) =>
          setMathEdit({ kind: 'block', pos, latex: String(node.attrs.latex ?? '') }),
      }),
      // Reads markdown when it is pasted. A line break in the text is a line break in the note.
      Markdown.configure({ markedOptions: { breaks: true } }),
      MathPaste,
      FindInNote,
      YouTubePlayers.configure({ labels: toolbarLabels.video }),
      // Keeps "5 * 3 * 2" as typed instead of making " 3 " italic.
      PlainEmphasis,
      // Without a note there is nowhere to keep the pictures, so they are left to the browser.
      ...(noteId === undefined
        ? []
        : [ImagePaste.configure({ onFiles: (files) => pictureTarget.add(files) })]),
      LinkShortcut.configure({ onOpen: (current) => setLinkEdit(readLink(current)) }),
    ],
    content: initialDocument,
    editorProps: {
      handleDOMEvents: {
        // A click or a tap opens the link, like in any app. Not while text is selected, so
        // selecting a word that is a link does not open it.
        click: (view, event) => {
          if (event.button !== 0 || event.shiftKey || event.altKey) return false
          if (!view.state.selection.empty) return false
          const target = event.target instanceof Element ? event.target : null
          const href = target?.closest('a[href]')?.getAttribute('href')
          if (!href) return false
          event.preventDefault()
          openLink(href)
          return true
        },
      },
      // Runs before the shortcuts of the editor: the user may have changed them in the settings.
      handleKeyDown: (_view, event) => {
        const current = editorRef.current
        if (!current) return false
        const pressed = shortcutFromEvent(event)
        const findKeys = shortcutsRef.current.find
        if (pressed !== null && findKeys !== undefined && sameShortcut(pressed, findKeys)) {
          // Not the search of the browser, which would look in the whole window.
          event.preventDefault()
          setFindOpen(true)
          return true
        }
        return handleShortcutKey(current, event, shortcutsRef.current, (target) =>
          setLinkEdit(readLink(target)),
        )
      },
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        class: 'rich-text flex-1 p-3 text-ink outline-none',
      },
    },
    onUpdate: ({ editor: updated }) => {
      const next = serializeContent(updated.getJSON())
      echoes.wrote(next)
      onChange(next)
    },
  })

  // A change that came from outside is shown as it is, without being written back as if the user
  // had made it. The cursor stays where it was, so someone reading or typing is not moved.
  useEffect(() => {
    if (!editor || editor.isDestroyed || !echoes.isExternal(content)) return
    const { from, to } = editor.state.selection
    editor.commands.setContent(parseContent(content), { emitUpdate: false })
    if (editor.isFocused) {
      const end = editor.state.doc.content.size
      editor.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) })
    }
  }, [content, editor, echoes])

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  async function addImageFiles(files: File[]) {
    if (noteId === undefined) return
    setImageError(null)
    for (const file of files) {
      try {
        const image = await addImageFromFile(noteId, file)
        if (!editor.isDestroyed) insertImage(editor, image.id)
      } catch (error) {
        const notImage = error instanceof ImageError && error.code === 'not-image'
        setImageError(notImage ? toolbarLabels.image.notImage : toolbarLabels.image.failed)
      }
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- the extension reads the latest function
    pictureTarget.add = (files) => void addImageFiles(files)
  })

  function closeMathDialog() {
    setMathEdit(null)
    editor.commands.focus()
  }

  function closeCellColorDialog() {
    setCellColorDialog(false)
    editor.commands.focus()
  }

  function closeBordersDialog() {
    setBordersDialog(false)
    editor.commands.focus()
  }

  function closeTableDialog() {
    setTableDialog(false)
    editor.commands.focus()
  }

  function closeLinkDialog() {
    setLinkEdit(null)
    editor.commands.focus()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <div className="flex min-h-48 flex-1 flex-col rounded-lg border border-line bg-surface-raised focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
        <EditorToolbar
          editor={editor}
          labels={toolbarLabels}
          shortcuts={shortcuts}
          link={{ onOpen: () => setLinkEdit(readLink(editor)) }}
          find={{
            open: findOpen,
            onToggle: () => {
              setFindOpen((open) => !open)
              if (findOpen) editor.commands.focus()
            },
          }}
          scan={{ onOpen: () => setScanOpen(true) }}
          image={
            noteId === undefined ? undefined : { onFiles: (files) => void addImageFiles(files) }
          }
          table={{
            onInsert: () => setTableDialog(true),
            onBorders: () => setBordersDialog(true),
            onCellColor: () => setCellColorDialog(true),
          }}
          math={{
            labels: mathLabels.menu,
            onWrite: (kind, latex) => setMathEdit({ kind, pos: null, latex }),
          }}
        />
        <CodeLanguageBar editor={editor} labels={toolbarLabels.codeLanguage} />
        {findOpen ? (
          <FindBar
            editor={editor}
            labels={toolbarLabels.find}
            onClose={() => {
              setFindOpen(false)
              editor.commands.focus()
            }}
          />
        ) : null}
        {imageError ? (
          // An error is never yellow: that colour is for sync conflicts only.
          <p role="alert" className="px-3 pt-2 text-sm text-accent">
            {imageError}
          </p>
        ) : null}
        {/* Only the text scrolls: the toolbar stays in place, on the phone just above the keyboard. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <EditorContent editor={editor} className="flex flex-1 flex-col" />
        </div>
        <WordCountLine editor={editor} label={toolbarLabels.wordCount} />
      </div>
      {tableDialog ? (
        <TableInsertDialog
          labels={toolbarLabels.table}
          onCreate={(rows, columns) => {
            setTableDialog(false)
            insertTable(editor, rows, columns)
          }}
          onClose={closeTableDialog}
        />
      ) : null}
      {bordersDialog ? (
        <TableBordersDialog
          labels={toolbarLabels.table}
          borders={currentBorders(editor)}
          recent={recentColors}
          onColorChosen={(hex) => setRecentColors(addRecentColor(recentColors, hex))}
          onApply={(borders) => {
            applyBorders(editor, borders)
            setBordersDialog(false)
          }}
          onClose={closeBordersDialog}
        />
      ) : null}
      {cellColorDialog ? (
        <TableCellColorDialog
          labels={toolbarLabels.table}
          color={currentCellColor(editor)}
          recent={recentColors}
          onColorChosen={(hex) => setRecentColors(addRecentColor(recentColors, hex))}
          onApply={(color) => {
            setCellValue(editor, 'backgroundColor', color)
            setCellColorDialog(false)
          }}
          onClose={closeCellColorDialog}
        />
      ) : null}
      {scanOpen ? (
        <ScanTextDialog
          labels={toolbarLabels.scan}
          onInsert={(text) => {
            setScanOpen(false)
            editor.chain().focus().insertContent(textToParagraphs(text)).run()
          }}
          onClose={() => {
            setScanOpen(false)
            editor.commands.focus()
          }}
        />
      ) : null}
      {linkEdit ? (
        <LinkDialog
          href={linkEdit.href}
          askText={!linkEdit.editing && !linkEdit.hasSelection}
          labels={toolbarLabels.link}
          onSave={(href, text) => {
            applyLink(editor, linkEdit, href, text)
            closeLinkDialog()
          }}
          onOpen={linkEdit.editing && linkEdit.href ? () => openLink(linkEdit.href) : undefined}
          onRemove={
            linkEdit.editing
              ? () => {
                  removeLink(editor)
                  closeLinkDialog()
                }
              : undefined
          }
          onClose={closeLinkDialog}
        />
      ) : null}
      {mathEdit ? (
        <MathEditDialog
          latex={mathEdit.latex}
          kind={mathEdit.kind}
          labels={mathLabels}
          onSave={(latex) => {
            const { kind, pos } = mathEdit
            if (pos === null) {
              insertMath(editor, kind, latex)
            } else {
              const chain = editor.chain()
              if (kind === 'block') chain.updateBlockMath({ latex, pos })
              else chain.updateInlineMath({ latex, pos })
              chain.run()
            }
            closeMathDialog()
          }}
          onDelete={
            mathEdit.pos === null
              ? undefined
              : () => {
                  const { kind, pos } = mathEdit
                  const chain = editor.chain()
                  if (pos === null) return
                  if (kind === 'block') chain.deleteBlockMath({ pos })
                  else chain.deleteInlineMath({ pos })
                  chain.run()
                  closeMathDialog()
                }
          }
          onClose={closeMathDialog}
        />
      ) : null}
    </div>
  )
}
