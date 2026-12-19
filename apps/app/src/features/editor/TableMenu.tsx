import type { Editor } from '@tiptap/react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import {
  canEditTable,
  canMergeCells,
  canSelectCells,
  canSplitCell,
  COLUMN_WIDTHS,
  mergeSelectedCells,
  runTableEdit,
  selectColumn,
  selectRow,
  setCellValue,
  setColumnWidth,
  splitSelectedCell,
  TABLE_EDITS,
} from './tableActions'
import type { ColumnWidthChoice } from './tableActions'
import {
  CELL_ALIGNS,
  CELL_VERTICAL_ALIGNS,
  currentCellAlign,
  currentCellVerticalAlign,
} from './cellStyle'
import type { CellAlign, CellVerticalAlign } from './cellStyle'
import type { BorderStyle } from './tableBorders'
import type { TableEditId } from './tableActions'

export type TableLabels = {
  // Name of the toolbar button, also its tooltip.
  button: string
  // Accessible name of the menu.
  menu: string
  insert: string
  // The dialog that asks how big the table is.
  insertTitle: string
  rows: string
  columns: string
  sizeHint: string
  create: string
  cancel: string
  // What can be done to the table the cursor is in.
  edits: Record<TableEditId, string>
  // The lines of the table: the menu entry and its window.
  borders: string
  bordersTitle: string
  borderStyle: string
  styles: Record<BorderStyle, string>
  borderWidth: string
  borderColor: string
  // The button that goes back to the color of the lines of the theme.
  defaultColor: string
  apply: string
  // The color picker of that window.
  picker: ColorPickerLabels
  // The width of a column: the entry of the menu and what it offers.
  columnWidth: {
    menu: string
    auto: string
    narrow: string
    normal: string
    wide: string
  }
  // What can be done to the cells that are selected.
  cells: {
    menu: string
    selectRow: string
    selectColumn: string
    merge: string
    split: string
    color: string
    // The window where the color behind the text is chosen.
    colorTitle: string
    noColor: string
    align: string
    alignments: Record<CellAlign, string>
    verticalAlignments: Record<CellVerticalAlign, string>
  }
}

export type TableMenuProps = {
  open: boolean
  // Where the menu appears, in window coordinates.
  x: number
  y: number
  editor: Editor
  labels: TableLabels
  // The user chose to make a table: the editor asks how big.
  onInsert: () => void
  // The user chose to change the lines of the table: the editor opens its window.
  onBorders: () => void
  // The user chose to change the color behind the text of the selected cells.
  onCellColor: () => void
  // True when a finger or the mouse opened the menu: the text keeps the focus.
  keepFocus: boolean
  onClose: () => void
}

// The one menu with everything about tables. The actions on a table are off when the cursor is
// not inside one.
export function TableMenu({
  open,
  x,
  y,
  editor,
  labels,
  onInsert,
  onBorders,
  onCellColor,
  keepFocus,
  onClose,
}: TableMenuProps) {
  const items: MenuItem[] = [
    { id: 'insert', label: labels.insert, onSelect: onInsert },
    {
      id: 'borders',
      label: labels.borders,
      disabled: !editor.isActive('table'),
      onSelect: onBorders,
    },
    {
      id: 'cells',
      label: labels.cells.menu,
      disabled: !canSelectCells(editor),
      items: [
        { id: 'selectRow', label: labels.cells.selectRow, onSelect: () => selectRow(editor) },
        {
          id: 'selectColumn',
          label: labels.cells.selectColumn,
          onSelect: () => selectColumn(editor),
        },
        {
          id: 'merge',
          label: labels.cells.merge,
          disabled: !canMergeCells(editor),
          separatorBefore: true,
          onSelect: () => mergeSelectedCells(editor),
        },
        {
          id: 'split',
          label: labels.cells.split,
          disabled: !canSplitCell(editor),
          onSelect: () => splitSelectedCell(editor),
        },
        {
          id: 'color',
          label: labels.cells.color,
          separatorBefore: true,
          onSelect: onCellColor,
        },
        {
          id: 'align',
          label: labels.cells.align,
          items: [
            ...CELL_ALIGNS.map((align) => ({
              id: align,
              label: labels.cells.alignments[align],
              checked: (currentCellAlign(editor) ?? 'left') === align,
              onSelect: () => setCellValue(editor, 'align', align),
            })),
            ...CELL_VERTICAL_ALIGNS.map((vertical, index) => ({
              id: vertical,
              label: labels.cells.verticalAlignments[vertical],
              checked: (currentCellVerticalAlign(editor) ?? 'top') === vertical,
              separatorBefore: index === 0,
              onSelect: () => setCellValue(editor, 'verticalAlign', vertical),
            })),
          ],
        },
      ],
    },
    {
      id: 'columnWidth',
      label: labels.columnWidth.menu,
      disabled: !canSelectCells(editor),
      items: [
        {
          id: 'auto',
          label: labels.columnWidth.auto,
          onSelect: () => setColumnWidth(editor, null),
        },
        ...(Object.keys(COLUMN_WIDTHS) as ColumnWidthChoice[]).map((choice) => ({
          id: choice,
          label: labels.columnWidth[choice],
          onSelect: () => setColumnWidth(editor, COLUMN_WIDTHS[choice]),
        })),
      ],
    },
    ...TABLE_EDITS.map((edit, index) => ({
      id: edit.id,
      label: labels.edits[edit.id],
      disabled: !canEditTable(editor, edit),
      danger: edit.danger,
      separatorBefore: index === 0 || (edit.danger && !TABLE_EDITS[index - 1]?.danger),
      onSelect: () => runTableEdit(editor, edit),
    })),
  ]

  return (
    <ContextMenu
      open={open}
      x={x}
      y={y}
      items={items}
      label={labels.menu}
      keepFocus={keepFocus}
      onClose={onClose}
    />
  )
}
