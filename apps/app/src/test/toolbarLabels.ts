import { EDITOR_ACTIONS } from '../features/editor/editorActions'
import type { EditorToolbarLabels } from '../features/editor/EditorToolbar'
import { MATH_INSERTIONS } from '../features/editor/mathActions'
import type { MathLabels } from '../features/editor/RichTextEditor'

// Labels for tests: every button is named after its action id (for example "bold").
export const toolbarLabels: EditorToolbarLabels = {
  label: 'Formatting',
  actions: Object.fromEntries(
    EDITOR_ACTIONS.map((action) => [action.id, action.id]),
  ) as EditorToolbarLabels['actions'],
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
