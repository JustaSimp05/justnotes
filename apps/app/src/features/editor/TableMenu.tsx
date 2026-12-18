import type { Editor } from '@tiptap/react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import { canEditTable, runTableEdit, TABLE_EDITS } from './tableActions'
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
