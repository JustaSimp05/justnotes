import { LABELS } from './i18n'
import { AppLockGate } from './features/lock/LockScreen'
import { NotesScreen } from './features/notes/NotesScreen'
import { useApplyAppearance, useLanguage } from './features/settings/useSettings'

export default function App() {
  useApplyAppearance()
  const labels = LABELS[useLanguage()]
  return (
    <AppLockGate labels={labels.lock}>
      <NotesScreen labels={labels} />
    </AppLockGate>
  )
}
