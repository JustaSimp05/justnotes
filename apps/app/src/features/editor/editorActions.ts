import type { ChainedCommands, Editor } from '@tiptap/react'

// Every action the editor can do lives in this list. The toolbar is built from it,
// and the keyboard shortcuts screen will be built from it too.

export type EditorActionId =
  | 'undo'
  | 'redo'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'code'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'outdent'
  | 'indent'
  | 'blockquote'
  | 'codeBlock'
  | 'horizontalRule'

export type EditorAction = {
  id: EditorActionId
  // Default keyboard shortcut, only used as a hint in the tooltip.
  shortcut?: string
  // Builds the command on a chain, so the same code can run it or only check it.
  command: (chain: ChainedCommands, editor: Editor) => ChainedCommands
  // Whether the formatting is on at the cursor (the button shows as pressed).
  isActive?: (editor: Editor) => boolean
}

function listItemType(editor: Editor) {
  return editor.isActive('taskItem') ? 'taskItem' : 'listItem'
}

export const EDITOR_ACTIONS: EditorAction[] = [
  { id: 'undo', shortcut: 'Ctrl+Z', command: (chain) => chain.undo() },
  { id: 'redo', shortcut: 'Ctrl+Shift+Z', command: (chain) => chain.redo() },
  {
    id: 'heading1',
    shortcut: 'Ctrl+Alt+1',
    command: (chain) => chain.toggleHeading({ level: 1 }),
    isActive: (editor) => editor.isActive('heading', { level: 1 }),
  },
  {
    id: 'heading2',
    shortcut: 'Ctrl+Alt+2',
    command: (chain) => chain.toggleHeading({ level: 2 }),
    isActive: (editor) => editor.isActive('heading', { level: 2 }),
  },
  {
    id: 'heading3',
    shortcut: 'Ctrl+Alt+3',
    command: (chain) => chain.toggleHeading({ level: 3 }),
    isActive: (editor) => editor.isActive('heading', { level: 3 }),
  },
  {
    id: 'bold',
    shortcut: 'Ctrl+B',
    command: (chain) => chain.toggleBold(),
    isActive: (editor) => editor.isActive('bold'),
  },
  {
    id: 'italic',
    shortcut: 'Ctrl+I',
    command: (chain) => chain.toggleItalic(),
    isActive: (editor) => editor.isActive('italic'),
  },
  {
    id: 'underline',
    shortcut: 'Ctrl+U',
    command: (chain) => chain.toggleUnderline(),
    isActive: (editor) => editor.isActive('underline'),
  },
  {
    id: 'strike',
    shortcut: 'Ctrl+Shift+S',
    command: (chain) => chain.toggleStrike(),
    isActive: (editor) => editor.isActive('strike'),
  },
  {
    id: 'code',
    shortcut: 'Ctrl+E',
    command: (chain) => chain.toggleCode(),
    isActive: (editor) => editor.isActive('code'),
  },
  {
    id: 'bulletList',
    shortcut: 'Ctrl+Shift+8',
    command: (chain) => chain.toggleBulletList(),
    isActive: (editor) => editor.isActive('bulletList'),
  },
  {
    id: 'orderedList',
    shortcut: 'Ctrl+Shift+7',
    command: (chain) => chain.toggleOrderedList(),
    isActive: (editor) => editor.isActive('orderedList'),
  },
  {
    id: 'taskList',
    shortcut: 'Ctrl+Shift+9',
    command: (chain) => chain.toggleTaskList(),
    isActive: (editor) => editor.isActive('taskList'),
  },
  {
    id: 'outdent',
    shortcut: 'Shift+Tab',
    command: (chain, editor) => chain.liftListItem(listItemType(editor)),
  },
  {
    id: 'indent',
    shortcut: 'Tab',
    command: (chain, editor) => chain.sinkListItem(listItemType(editor)),
  },
  {
    id: 'blockquote',
    shortcut: 'Ctrl+Shift+B',
    command: (chain) => chain.toggleBlockquote(),
    isActive: (editor) => editor.isActive('blockquote'),
  },
  {
    id: 'codeBlock',
    shortcut: 'Ctrl+Alt+C',
    command: (chain) => chain.toggleCodeBlock(),
    isActive: (editor) => editor.isActive('codeBlock'),
  },
  { id: 'horizontalRule', command: (chain) => chain.setHorizontalRule() },
]

export function runEditorAction(editor: Editor, action: EditorAction): void {
  action.command(editor.chain().focus(), editor).run()
}

export function canRunEditorAction(editor: Editor, action: EditorAction): boolean {
  return action.command(editor.can().chain(), editor).run()
}
