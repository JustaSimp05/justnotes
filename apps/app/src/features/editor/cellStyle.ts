import type { Editor } from '@tiptap/react'
import { isHexColor } from '../colors/colors'

// How the text sits in a cell, and the color behind it. It belongs to each cell.
export const CELL_ALIGNS = ['left', 'center', 'right'] as const
export type CellAlign = (typeof CELL_ALIGNS)[number]

export const CELL_VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const
export type CellVerticalAlign = (typeof CELL_VERTICAL_ALIGNS)[number]

// What comes from a saved note or a pasted page is not trusted: anything that is not one of the
// known values is left out.
export function sanitizeCellAlign(value: unknown): CellAlign | null {
  return CELL_ALIGNS.find((align) => align === value) ?? null
}

export function sanitizeCellVerticalAlign(value: unknown): CellVerticalAlign | null {
  return CELL_VERTICAL_ALIGNS.find((align) => align === value) ?? null
}

export function sanitizeCellColor(value: unknown): string | null {
  return isHexColor(value) ? value : null
}

// The attribute of the cell the cursor is in (or of the first selected one). A header cell and a
// normal cell are both cells here.
function cellAttribute(editor: Editor, name: string): unknown {
  const attributes = editor.isActive('tableHeader')
    ? editor.getAttributes('tableHeader')
    : editor.getAttributes('tableCell')
  return attributes[name]
}

export function currentCellColor(editor: Editor): string | null {
  return sanitizeCellColor(cellAttribute(editor, 'backgroundColor'))
}

export function currentCellAlign(editor: Editor): CellAlign | null {
  return sanitizeCellAlign(cellAttribute(editor, 'align'))
}

export function currentCellVerticalAlign(editor: Editor): CellVerticalAlign | null {
  return sanitizeCellVerticalAlign(cellAttribute(editor, 'verticalAlign'))
}
