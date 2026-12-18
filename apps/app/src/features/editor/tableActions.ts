import type { ChainedCommands, Editor } from '@tiptap/react'

// The biggest table the dialog makes. A bigger one is hard to use on a phone, and rows and
// columns can always be added afterwards.
export const MAX_TABLE_ROWS = 30
export const MAX_TABLE_COLUMNS = 10
export const DEFAULT_TABLE_ROWS = 3
export const DEFAULT_TABLE_COLUMNS = 3

export function clampTableSize(value: number, max: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(max, Math.max(1, Math.round(value)))
}

// Puts a new table at the cursor. The first row is the header. Gives false when it could not.
export function insertTable(editor: Editor, rows: number, columns: number): boolean {
  return editor
    .chain()
    .focus()
    .insertTable({
      rows: clampTableSize(rows, MAX_TABLE_ROWS),
      cols: clampTableSize(columns, MAX_TABLE_COLUMNS),
      withHeaderRow: true,
    })
    .run()
}

export type TableEditId =
  | 'addRowBefore'
  | 'addRowAfter'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteRow'
  | 'deleteColumn'
  | 'toggleHeaderRow'
  | 'deleteTable'

export type TableEdit = {
  id: TableEditId
  command: (chain: ChainedCommands) => ChainedCommands
  // Takes something away: shown apart and in the color of the dangerous actions.
  danger?: boolean
}

// What can be done to the table the cursor is in. Each one is also a button of the table menu.
export const TABLE_EDITS: TableEdit[] = [
  { id: 'addRowBefore', command: (chain) => chain.addRowBefore() },
  { id: 'addRowAfter', command: (chain) => chain.addRowAfter() },
  { id: 'addColumnBefore', command: (chain) => chain.addColumnBefore() },
  { id: 'addColumnAfter', command: (chain) => chain.addColumnAfter() },
  { id: 'toggleHeaderRow', command: (chain) => chain.toggleHeaderRow() },
  { id: 'deleteRow', command: (chain) => chain.deleteRow(), danger: true },
  { id: 'deleteColumn', command: (chain) => chain.deleteColumn(), danger: true },
  { id: 'deleteTable', command: (chain) => chain.deleteTable(), danger: true },
]

export function canEditTable(editor: Editor, edit: TableEdit): boolean {
  return edit.command(editor.can().chain()).run()
}

export function runTableEdit(editor: Editor, edit: TableEdit): void {
  edit.command(editor.chain().focus()).run()
}
