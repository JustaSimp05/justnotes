import { LABELS } from './i18n'
import { NotesScreen } from './features/notes/NotesScreen'
import { useApplyAppearance, useLanguage } from './features/settings/useSettings'

export default function App() {
  useApplyAppearance()
  return <NotesScreen labels={LABELS[useLanguage()]} />
}
