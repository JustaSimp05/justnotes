import type { CodeLanguageLabels } from './CodeLanguageBar'
import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  canRunEditorAction,
  EDITOR_ACTIONS,
  runEditorAction,
  type EditorActionId,
} from './editorActions'
import type { FindLabels } from './FindBar'
import type { VideoLabels } from './videoExtension'
import type { ImageLabels } from './imageExtension'
import type { ScanTextLabels } from '../ocr/ScanTextDialog'
import type { LinkLabels } from './LinkDialog'
import { insertMath } from './mathActions'
import type { MathKind } from './mathActions'
import { LINK_SHORTCUT } from './linkShortcutExtension'
import { DEFAULT_SHORTCUTS, FIND_SHORTCUT } from './shortcuts'
import type { ShortcutId, ShortcutMap } from './shortcuts'
import { MathMenu } from './MathMenu'
import type { MathMenuLabels } from './MathMenu'
import { TableMenu } from './TableMenu'
import type { TableLabels } from './TableMenu'

export type EditorToolbarLabels = {
  // Accessible name of the whole toolbar.
  label: string
  // Name of each button, also shown as its tooltip.
  actions: Record<EditorActionId, string>
  // The button that looks for words in the note, and its bar.
  find: FindLabels
  // The list of languages of a block of code.
  codeLanguage: CodeLanguageLabels
  // How long the note is, shown under its text.
  wordCount: (words: number, characters: number) => string
  // The link button and its dialog.
  link: LinkLabels
  // The button that reads the text of a photo, and its window.
  scan: ScanTextLabels
  // The player of the videos linked in the note.
  video: VideoLabels
  // How the pictures of the note are described.
  image: ImageLabels
  // The table button, its menu and its dialog.
  table: TableLabels
}

export type EditorToolbarLink = {
  // The user pressed the link button: the editor opens its dialog.
  onOpen: () => void
}

export type EditorToolbarImage = {
  // The user chose pictures in the file picker of the image button.
  onFiles: (files: File[]) => void
}

export type EditorToolbarMath = {
  labels: MathMenuLabels
  // The user chose to write a formula (empty, or from a template): the editor opens its dialog.
  onWrite: (kind: MathKind, latex: string) => void
}

export type EditorToolbarTable = {
  // The user chose to make a table: the editor asks how big it is.
  onInsert: () => void
  // The user chose to change the lines of a table: the editor opens its window.
  onBorders: () => void
  // The user chose to change the color of the selected cells: the editor opens its window.
  onCellColor: () => void
}

export type EditorToolbarProps = {
  editor: Editor
  labels: EditorToolbarLabels
  // The link button. Without it the toolbar has no link button.
  link?: EditorToolbarLink
  // The button that reads text from a photo. Without it the toolbar has none.
  scan?: { onOpen: () => void }
  // The search button. Without it the toolbar has no search.
  find?: { open: boolean; onToggle: () => void }
  // The image button. Without it the toolbar has no image button.
  image?: EditorToolbarImage
  // The math button. Without it the toolbar has no math.
  math?: EditorToolbarMath
  // The table button. Without it the toolbar has no table.
  table?: EditorToolbarTable
  // The shortcut of each action, shown in its tooltip. Without it the defaults are shown.
  shortcuts?: ShortcutMap
}

// The buttons whose icon points to one side. In a right-to-left language the icon is mirrored.
const MIRRORED_IN_RTL: EditorActionId[] = ['undo', 'redo', 'indent', 'outdent']

type IconProps = { children: ReactNode }

function Icon({ children }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const listLines = (
  <>
    <line x1="9" x2="21" y1="6" y2="6" />
    <line x1="9" x2="21" y1="12" y2="12" />
    <line x1="9" x2="21" y1="18" y2="18" />
  </>
)

const indentLines = (
  <>
    <line x1="21" x2="11" y1="6" y2="6" />
    <line x1="21" x2="11" y1="12" y2="12" />
    <line x1="21" x2="11" y1="18" y2="18" />
  </>
)

function Glyph({ children }: IconProps) {
  return (
    <span aria-hidden="true" className="text-sm leading-none font-semibold">
      {children}
    </span>
  )
}

const BUTTON_CONTENT: Record<EditorActionId, ReactNode> = {
  undo: (
    <Icon>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Icon>
  ),
  redo: (
    <Icon>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </Icon>
  ),
  heading1: <Glyph>H1</Glyph>,
  heading2: <Glyph>H2</Glyph>,
  heading3: <Glyph>H3</Glyph>,
  bold: (
    <Icon>
      <path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />
    </Icon>
  ),
  italic: (
    <Icon>
      <line x1="19" x2="10" y1="4" y2="4" />
      <line x1="14" x2="5" y1="20" y2="20" />
      <line x1="15" x2="9" y1="4" y2="20" />
    </Icon>
  ),
  underline: (
    <Icon>
      <path d="M6 4v6a6 6 0 0 0 12 0V4" />
      <line x1="4" x2="20" y1="20" y2="20" />
    </Icon>
  ),
  strike: (
    <Icon>
      <path d="M16 4H9a3 3 0 0 0-2.83 4" />
      <path d="M14 12a4 4 0 0 1 0 8H6" />
      <line x1="4" x2="20" y1="12" y2="12" />
    </Icon>
  ),
  code: (
    <Icon>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </Icon>
  ),
  bulletList: (
    <Icon>
      {listLines}
      <line x1="3" x2="3.01" y1="6" y2="6" />
      <line x1="3" x2="3.01" y1="12" y2="12" />
      <line x1="3" x2="3.01" y1="18" y2="18" />
    </Icon>
  ),
  orderedList: (
    <Icon>
      {listLines}
      <path d="M3.5 4.5 5 4v4" />
      <path d="M3.5 14h3" />
      <path d="M3.5 17.5h3l-3 3h3" />
    </Icon>
  ),
  taskList: (
    <Icon>
      <rect x="3" y="4" width="6" height="6" rx="1" />
      <path d="m3 16 2 2 4-4" />
      <line x1="13" x2="21" y1="7" y2="7" />
      <line x1="13" x2="21" y1="17" y2="17" />
    </Icon>
  ),
  outdent: (
    <Icon>
      <polyline points="7 8 3 12 7 16" />
      {indentLines}
    </Icon>
  ),
  indent: (
    <Icon>
      <polyline points="3 8 7 12 3 16" />
      {indentLines}
    </Icon>
  ),
  blockquote: <Glyph>“ ”</Glyph>,
  codeBlock: (
    <Icon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="m10 9-3 3 3 3" />
      <path d="m14 15 3-3-3-3" />
    </Icon>
  ),
  horizontalRule: (
    <Icon>
      <line x1="3" x2="21" y1="12" y2="12" />
    </Icon>
  ),
}

// A thin line is drawn before the first button of each of these groups.
const GROUP_STARTS: EditorActionId[] = ['heading1', 'bold', 'bulletList', 'blockquote']

type ButtonState = { active: boolean; enabled: boolean }

const BUTTON_CLASS =
  'inline-flex size-9 items-center justify-center rounded-md text-ink transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:bg-accent-soft aria-pressed:text-accent aria-expanded:bg-accent-soft aria-expanded:text-accent'

export function EditorToolbar({
  editor,
  labels,
  link,
  find,
  scan,
  image,
  math,
  table,
  shortcuts,
}: EditorToolbarProps) {
  const shortcutOf = (id: ShortcutId) => (shortcuts ?? DEFAULT_SHORTCUTS)[id]
  const linkActive = useEditorState({
    editor,
    selector: ({ editor: current }) => current?.isActive('link') ?? false,
  })
  const mathButton = useRef<HTMLButtonElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const [mathMenuAt, setMathMenuAt] = useState<{
    x: number
    y: number
    byKeyboard: boolean
  } | null>(null)

  const tableButton = useRef<HTMLButtonElement>(null)
  const [tableMenuAt, setTableMenuAt] = useState<{
    x: number
    y: number
    byKeyboard: boolean
  } | null>(null)

  function openTableMenu(byKeyboard: boolean) {
    const rect = tableButton.current?.getBoundingClientRect()
    if (rect) setTableMenuAt({ x: rect.left, y: rect.bottom + 4, byKeyboard })
  }

  function openMathMenu(byKeyboard: boolean) {
    const rect = mathButton.current?.getBoundingClientRect()
    if (rect) setMathMenuAt({ x: rect.left, y: rect.bottom + 4, byKeyboard })
  }

  const states = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const result: Partial<Record<EditorActionId, ButtonState>> = {}
      if (!current) return result
      for (const action of EDITOR_ACTIONS) {
        result[action.id] = {
          active: action.isActive?.(current) ?? false,
          enabled: canRunEditorAction(current, action),
        }
      }
      return result
    },
  })

  return (
    <div
      role="toolbar"
      aria-label={labels.label}
      className="z-10 flex shrink-0 items-center gap-0.5 overflow-x-auto border-line bg-surface-raised p-1.5 max-md:order-last max-md:border-t md:border-b"
    >
      {EDITOR_ACTIONS.map((action) => {
        const name = labels.actions[action.id]
        const state = states[action.id]
        const isToggle = action.isActive !== undefined
        return (
          <div key={action.id} className="flex shrink-0 items-center gap-0.5">
            {GROUP_STARTS.includes(action.id) && (
              <span
                role="separator"
                aria-orientation="vertical"
                className="mx-1 h-5 w-px bg-line"
              />
            )}
            <button
              type="button"
              aria-label={name}
              aria-pressed={isToggle ? (state?.active ?? false) : undefined}
              title={shortcutOf(action.id) ? `${name} (${shortcutOf(action.id)})` : name}
              disabled={!(state?.enabled ?? true)}
              // Keep the cursor in the text: the click must not move the focus to the button.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runEditorAction(editor, action)}
              className={`${BUTTON_CLASS} ${
                MIRRORED_IN_RTL.includes(action.id) ? 'rtl:[&>svg]:-scale-x-100' : ''
              }`}
            >
              {BUTTON_CONTENT[action.id]}
            </button>
          </div>
        )
      })}
      {find ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <span role="separator" aria-orientation="vertical" className="mx-1 h-5 w-px bg-line" />
          <button
            type="button"
            aria-label={labels.find.button}
            aria-pressed={find.open}
            title={`${labels.find.button} (${shortcutOf('find') ?? FIND_SHORTCUT})`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={find.onToggle}
            className={BUTTON_CLASS}
          >
            <Icon>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </Icon>
          </button>
        </div>
      ) : null}
      {scan ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-label={labels.scan.button}
            title={labels.scan.button}
            onMouseDown={(event) => event.preventDefault()}
            onClick={scan.onOpen}
            className={BUTTON_CLASS}
          >
            <Icon>
              <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
              <path d="M7 8h10M7 12h10M7 16h6" />
            </Icon>
          </button>
        </div>
      ) : null}
      {link || image || math || table ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <span role="separator" aria-orientation="vertical" className="mx-1 h-5 w-px bg-line" />
          {link ? (
            <button
              type="button"
              aria-label={labels.link.button}
              aria-pressed={linkActive}
              title={`${labels.link.button} (${shortcutOf('link') ?? LINK_SHORTCUT})`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={link.onOpen}
              className={BUTTON_CLASS}
            >
              <Icon>
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </Icon>
            </button>
          ) : null}
          {image ? (
            <>
              <button
                type="button"
                aria-label={labels.image.button}
                title={labels.image.button}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => imageInput.current?.click()}
                className={BUTTON_CLASS}
              >
                <Icon>
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" />
                </Icon>
              </button>
              {/* The picker opens from the button. On a phone "image/*" offers the gallery and the camera. */}
              <input
                ref={imageInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                tabIndex={-1}
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? [])
                  // Reset it, so choosing the same file again still counts as a change.
                  event.target.value = ''
                  if (files.length > 0) image.onFiles(files)
                }}
              />
            </>
          ) : null}
          {table ? (
            <>
              <button
                ref={tableButton}
                type="button"
                aria-label={labels.table.button}
                aria-haspopup="menu"
                aria-expanded={tableMenuAt !== null}
                title={labels.table.button}
                onMouseDown={(event) => event.preventDefault()}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) =>
                  tableMenuAt ? setTableMenuAt(null) : openTableMenu(event.detail === 0)
                }
                className={BUTTON_CLASS}
              >
                <Icon>
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <path d="M3 9h18" />
                  <path d="M3 15h18" />
                  <path d="M9 3v18" />
                  <path d="M15 3v18" />
                </Icon>
              </button>
              <TableMenu
                open={tableMenuAt !== null}
                x={tableMenuAt?.x ?? 0}
                y={tableMenuAt?.y ?? 0}
                editor={editor}
                labels={labels.table}
                onInsert={table.onInsert}
                onBorders={table.onBorders}
                onCellColor={table.onCellColor}
                keepFocus={!(tableMenuAt?.byKeyboard ?? false)}
                onClose={() => setTableMenuAt(null)}
              />
            </>
          ) : null}
          {math ? (
            <>
              <button
                ref={mathButton}
                type="button"
                aria-label={math.labels.button}
                aria-haspopup="menu"
                aria-expanded={mathMenuAt !== null}
                title={math.labels.button}
                onMouseDown={(event) => event.preventDefault()}
                // The open menu closes when the pointer goes down outside it. Not on this button:
                // its click closes the menu, so it does not open again right away.
                onPointerDown={(event) => event.stopPropagation()}
                // A click with no pointer (detail 0) comes from the keyboard.
                onClick={(event) =>
                  mathMenuAt ? setMathMenuAt(null) : openMathMenu(event.detail === 0)
                }
                className={BUTTON_CLASS}
              >
                <Glyph>∑</Glyph>
              </button>
              <MathMenu
                open={mathMenuAt !== null}
                x={mathMenuAt?.x ?? 0}
                y={mathMenuAt?.y ?? 0}
                labels={math.labels}
                onWrite={math.onWrite}
                onInsert={(kind, latex) => insertMath(editor, kind, latex)}
                keepFocus={!(mathMenuAt?.byKeyboard ?? false)}
                onClose={() => setMathMenuAt(null)}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
