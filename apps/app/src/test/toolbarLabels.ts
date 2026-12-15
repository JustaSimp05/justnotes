import { EDITOR_ACTIONS } from '../features/editor/editorActions'
import type { EditorToolbarLabels } from '../features/editor/EditorToolbar'
import type { MathEditDialogLabels } from '../features/editor/MathEditDialog'

// Labels for tests: every button is named after its action id (for example "bold").
export const toolbarLabels: EditorToolbarLabels = {
  label: 'Formatting',
  actions: Object.fromEntries(
    EDITOR_ACTIONS.map((action) => [action.id, action.id]),
  ) as EditorToolbarLabels['actions'],
}

export const mathLabels: MathEditDialogLabels = {
  title: 'Edit formula',
  field: 'Formula (LaTeX)',
  hint: 'For example: x^2 + y^2 = z^2',
  save: 'Save',
  delete: 'Delete formula',
  cancel: 'Cancel',
}
