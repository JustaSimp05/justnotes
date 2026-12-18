import type { Editor } from '@tiptap/react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { canEditTable, runTableEdit, TABLE_EDITS } from './tableActions'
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
  keepFocus,
  onClose,
}: TableMenuProps) {
  const items: MenuItem[] = [
    { id: 'insert', label: labels.insert, onSelect: onInsert },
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
