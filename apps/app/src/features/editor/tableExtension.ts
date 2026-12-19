import { Table, TableCell, TableHeader } from '@tiptap/extension-table'
import { readableTextColor } from '../colors/colors'
import { sanitizeCellAlign, sanitizeCellColor, sanitizeCellVerticalAlign } from './cellStyle'
import { sanitizeBorderColor, sanitizeBorderStyle, sanitizeBorderWidth } from './tableBorders'

// The table of the editor, with the look of its lines kept in the table itself. The values are
// written as data attributes (to read them back) and as CSS variables (to draw them).
export const NoteTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      borderStyle: {
        default: 'all',
        parseHTML: (element) => sanitizeBorderStyle(element.getAttribute('data-borders')),
        renderHTML: (attributes) => ({
          'data-borders': sanitizeBorderStyle(attributes.borderStyle),
        }),
      },
      borderWidth: {
        default: 1,
        parseHTML: (element) => sanitizeBorderWidth(element.getAttribute('data-border-width')),
        renderHTML: (attributes) => {
          const width = sanitizeBorderWidth(attributes.borderWidth)
          return { 'data-border-width': width, style: `--table-border-width: ${width}px` }
        },
      },
      borderColor: {
        default: null,
        parseHTML: (element) => sanitizeBorderColor(element.getAttribute('data-border-color')),
        renderHTML: (attributes) => {
          // Only a color in the form "#rrggbb" gets here, so it cannot carry anything else.
          const color = sanitizeBorderColor(attributes.borderColor)
          return color === null
            ? {}
            : { 'data-border-color': color, style: `--table-border-color: ${color}` }
        },
      },
    }
  },
})

// The attributes that both kinds of cell (normal and header) have. Each one is written as a data
// attribute (to read it back) and as style (to draw it); the styles of the attributes are joined.
// Only values that were checked get to the style, so it cannot carry anything else.
function cellAttributes() {
  return {
    backgroundColor: {
      default: null,
      parseHTML: (element: HTMLElement) =>
        sanitizeCellColor(element.getAttribute('data-background')),
      renderHTML: (attributes: Record<string, unknown>) => {
        const color = sanitizeCellColor(attributes.backgroundColor)
        // The text color is chosen to be readable on the background.
        return color === null
          ? {}
          : {
              'data-background': color,
              style: `background-color: ${color}; color: ${readableTextColor(color)}`,
            }
      },
    },
    align: {
      default: null,
      // The alignment of a pasted table is kept (it is about how the text reads, not about the
      // look of the page); the colors and lines of the page are not.
      parseHTML: (element: HTMLElement) =>
        sanitizeCellAlign(
          element.getAttribute('data-align') ||
            element.style.textAlign ||
            element.getAttribute('align'),
        ),
      renderHTML: (attributes: Record<string, unknown>) => {
        const align = sanitizeCellAlign(attributes.align)
        return align === null ? {} : { 'data-align': align, style: `text-align: ${align}` }
      },
    },
    verticalAlign: {
      default: null,
      parseHTML: (element: HTMLElement) =>
        sanitizeCellVerticalAlign(element.getAttribute('data-valign')),
      renderHTML: (attributes: Record<string, unknown>) => {
        const vertical = sanitizeCellVerticalAlign(attributes.verticalAlign)
        return vertical === null
          ? {}
          : { 'data-valign': vertical, style: `vertical-align: ${vertical}` }
      },
    },
  }
}

export const NoteTableCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes() }
  },
})

export const NoteTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes() }
  },
})
