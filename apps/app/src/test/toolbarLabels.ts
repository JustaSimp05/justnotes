import { EDITOR_ACTIONS } from '../features/editor/editorActions'
import type { EditorToolbarLabels } from '../features/editor/EditorToolbar'

// Labels for tests: every button is named after its action id (for example "bold").
export const toolbarLabels: EditorToolbarLabels = {
  label: 'Formatting',
  actions: Object.fromEntries(
    EDITOR_ACTIONS.map((action) => [action.id, action.id]),
  ) as EditorToolbarLabels['actions'],
}
