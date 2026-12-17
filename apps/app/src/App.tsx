import { LABELS } from './i18n'
import { AppLockGate } from './features/lock/LockScreen'
import { NotesScreen } from './features/notes/NotesScreen'
import { useApplyAppearance, useLanguage } from './features/settings/useSettings'
import { ConflictColor } from './features/sync/ConflictColor'
import { SyncRunner } from './features/sync/SyncRunner'
import { TrashSweeper } from './features/trash/TrashSweeper'

export default function App() {
  useApplyAppearance()
  const labels = LABELS[useLanguage()]
  return (
    <AppLockGate labels={labels.lock}>
      <SyncRunner />
      <ConflictColor />
      <TrashSweeper />
      <NotesScreen labels={labels} />
    </AppLockGate>
  )
}
