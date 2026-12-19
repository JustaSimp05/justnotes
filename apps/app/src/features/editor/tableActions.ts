import { CellSelection, selectionCell } from '@tiptap/pm/tables'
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

// Selecting cells: the actions on cells (merge, color, alignment) work on the cells that are
// selected. Dragging over them selects them with a mouse. These two make the same selection from
// the menu, which is the way on a phone.
function cellUnderCursor(editor: Editor) {
  // It throws when the cursor is not in a table.
  try {
    return selectionCell(editor.state)
  } catch {
    return null
  }
}

export function canSelectCells(editor: Editor): boolean {
  return cellUnderCursor(editor) !== null
}

export function selectRow(editor: Editor): boolean {
  const cell = cellUnderCursor(editor)
  if (cell === null) return false
  editor.view.dispatch(editor.state.tr.setSelection(CellSelection.rowSelection(cell)))
  editor.view.focus()
  return true
}

export function selectColumn(editor: Editor): boolean {
  const cell = cellUnderCursor(editor)
  if (cell === null) return false
  editor.view.dispatch(editor.state.tr.setSelection(CellSelection.colSelection(cell)))
  editor.view.focus()
  return true
}

export function canMergeCells(editor: Editor): boolean {
  return editor.can().mergeCells()
}

export function canSplitCell(editor: Editor): boolean {
  return editor.can().splitCell()
}

export function mergeSelectedCells(editor: Editor): boolean {
  return editor.chain().focus().mergeCells().run()
}

export function splitSelectedCell(editor: Editor): boolean {
  return editor.chain().focus().splitCell().run()
}

// Changes one thing of the cells that are selected. null takes it away.
export function setCellValue(
  editor: Editor,
  name: 'backgroundColor' | 'align' | 'verticalAlign',
  value: string | null,
): boolean {
  return editor.chain().focus().setCellAttribute(name, value).run()
}
