import { Table } from '@tiptap/extension-table'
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
