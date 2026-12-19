import { EDITOR_ACTIONS } from '../features/editor/editorActions'
import { colorPickerLabels } from './colorPickerLabels'
import type { EditorToolbarLabels } from '../features/editor/EditorToolbar'
import { MATH_INSERTIONS } from '../features/editor/mathActions'
import type { MathLabels } from '../features/editor/RichTextEditor'

// Labels for tests: every button is named after its action id (for example "bold").
export const toolbarLabels: EditorToolbarLabels = {
  label: 'Formatting',
  actions: Object.fromEntries(
    EDITOR_ACTIONS.map((action) => [action.id, action.id]),
  ) as EditorToolbarLabels['actions'],
  image: {
    alt: 'Picture',
    missing: 'Picture not available',
    button: 'Insert image',
    notImage: 'That file is not an image',
    failed: 'The image could not be added',
    size: 'Image size',
    resizeHandle: 'Resize image',
    caption: 'Caption',
    captionPlaceholder: 'Write a caption…',
  },
  table: {
    button: 'Table',
    menu: 'Table options',
    insert: 'Insert table…',
    insertTitle: 'Insert table',
    rows: 'Rows',
    columns: 'Columns',
    sizeHint: 'Up to 30 rows and 10 columns',
    create: 'Insert',
    cancel: 'Cancel',
    edits: {
      addRowBefore: 'Add row above',
      addRowAfter: 'Add row below',
      addColumnBefore: 'Add column on the left',
      addColumnAfter: 'Add column on the right',
      toggleHeaderRow: 'Header row',
      deleteRow: 'Delete row',
      deleteColumn: 'Delete column',
      deleteTable: 'Delete table',
    },
    borders: 'Borders…',
    bordersTitle: 'Table borders',
    borderStyle: 'Lines that are drawn',
    styles: {
      all: 'All lines',
      horizontal: 'Horizontal lines only',
      outer: 'Outline only',
      none: 'No lines',
    },
    borderWidth: 'Thickness',
    borderColor: 'Color of the lines',
    defaultColor: 'Theme color',
    apply: 'Apply',
    picker: colorPickerLabels,
    cells: {
      menu: 'Cells',
      selectRow: 'Select row',
      selectColumn: 'Select column',
      merge: 'Merge cells',
      split: 'Split cell',
      color: 'Background color…',
      colorTitle: 'Cell background color',
      noColor: 'No color',
      align: 'Alignment',
      alignments: { left: 'Left', center: 'Center', right: 'Right' },
      verticalAlignments: { top: 'Top', middle: 'Middle', bottom: 'Bottom' },
    },
  },
  link: {
    button: 'Link',
    insertTitle: 'Insert link',
    editTitle: 'Edit link',
    url: 'Link address',
    urlHint: 'For example: https://example.com',
    urlError: 'Type a valid address, for example https://example.com',
    open: 'Open link',
    text: 'Link text',
    textHint: 'If you leave it empty, the address is shown',
    save: 'Save',
    remove: 'Remove link',
    cancel: 'Cancel',
  },
}

export const mathLabels: MathLabels = {
  title: 'Edit formula',
  insertTitle: 'Insert formula',
  field: 'Formula (LaTeX)',
  hint: 'For example: x^2 + y^2 = z^2',
  preview: 'Preview',
  previewEmpty: 'Type the formula to see it here',
  previewError: 'The formula is not valid yet',
  save: 'Save',
  delete: 'Delete formula',
  cancel: 'Cancel',
  menu: {
    button: 'Math',
    menu: 'Math options',
    inline: 'Inline formula',
    block: 'Block formula',
    groups: { templates: 'Templates', greek: 'Greek letters', operators: 'Operators' },
    // Every template and symbol is named after its id (for example "fraction").
    items: Object.fromEntries(MATH_INSERTIONS.map((item) => [item.id, item.id])),
  },
}
