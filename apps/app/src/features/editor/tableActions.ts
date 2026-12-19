import { CellSelection, selectionCell, TableMap } from '@tiptap/pm/tables'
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

// The widths a column can be given from the menu, in pixels. A column can also be given any width
// by dragging its edge with the mouse.
export const COLUMN_WIDTHS = { narrow: 80, normal: 150, wide: 260 } as const
export type ColumnWidthChoice = keyof typeof COLUMN_WIDTHS

// Gives a width, in pixels, to the column of the cursor (or to the columns of the selected
// cells). null goes back to the automatic width, which shares the room equally. Gives false when
// the cursor is not in a table.
export function setColumnWidth(editor: Editor, width: number | null): boolean {
  const cell = cellUnderCursor(editor)
  if (cell === null) return false
  const { state } = editor
  const table = cell.node(-1)
  const start = cell.start(-1)
  const map = TableMap.get(table)
  const selection = state.selection
  const rect =
    selection instanceof CellSelection
      ? map.rectBetween(selection.$anchorCell.pos - start, selection.$headCell.pos - start)
      : map.findCell(cell.pos - start)
  const tr = state.tr
  const done = new Set<number>()
  for (let row = 0; row < map.height; row += 1) {
    for (let column = rect.left; column < rect.right; column += 1) {
      const position = map.map[row * map.width + column]
      if (position === undefined || done.has(position)) continue
      done.add(position)
      const node = table.nodeAt(position)
      if (!node) continue
      const colspan = Number(node.attrs.colspan ?? 1)
      const widths: number[] = Array.isArray(node.attrs.colwidth)
        ? [...(node.attrs.colwidth as number[])]
        : new Array<number>(colspan).fill(0)
      // A cell that spans columns has one width for each of them.
      widths[column - map.colCount(position)] = width ?? 0
      tr.setNodeMarkup(start + position, null, {
        ...node.attrs,
        colwidth: widths.some((value) => value > 0) ? widths : null,
      })
    }
  }
  if (!tr.docChanged) return false
  editor.view.dispatch(tr)
  editor.view.focus()
  return true
}
