import type { Editor } from '@tiptap/react'
import { isHexColor } from '../colors/colors'

// How the lines of a table look. It belongs to each table, so every table can have its own.
export const BORDER_STYLES = ['all', 'horizontal', 'outer', 'none'] as const
export type BorderStyle = (typeof BORDER_STYLES)[number]

// Thickness of the lines, in pixels.
export const BORDER_WIDTHS = [1, 2, 3, 4] as const

export type TableBorders = {
  style: BorderStyle
  width: number
  // "#rrggbb", or null for the color of the lines of the theme.
  color: string | null
}

export const DEFAULT_BORDERS: TableBorders = { style: 'all', width: 1, color: null }

// What comes from a saved note or from a pasted page is not trusted: anything that is not one of
// the known values becomes the default.
export function sanitizeBorderStyle(value: unknown): BorderStyle {
  return BORDER_STYLES.find((style) => style === value) ?? DEFAULT_BORDERS.style
}

export function sanitizeBorderWidth(value: unknown): number {
  const width = Number(value)
  return BORDER_WIDTHS.find((allowed) => allowed === width) ?? DEFAULT_BORDERS.width
}

export function sanitizeBorderColor(value: unknown): string | null {
  return isHexColor(value) ? value : null
}

export function readBorders(attributes: Record<string, unknown>): TableBorders {
  return {
    style: sanitizeBorderStyle(attributes.borderStyle),
    width: sanitizeBorderWidth(attributes.borderWidth),
    color: sanitizeBorderColor(attributes.borderColor),
  }
}

// The lines of the table the cursor is in.
export function currentBorders(editor: Editor): TableBorders {
  return readBorders(editor.getAttributes('table'))
}

// Changes the lines of the table the cursor is in. Gives false when the cursor is not in a table.
export function applyBorders(editor: Editor, borders: TableBorders): boolean {
  return editor
    .chain()
    .focus()
    .updateAttributes('table', {
      borderStyle: borders.style,
      borderWidth: borders.width,
      borderColor: borders.color,
    })
    .run()
}
