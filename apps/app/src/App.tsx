import { useLabels } from './i18n/useLabels'
import { AndroidBackButton } from './components/back/AndroidBackButton'
import { AppLockGate } from './features/lock/LockScreen'
import { NotesScreen } from './features/notes/NotesScreen'
import { RestorePointMaker } from './features/restorePoints/RestorePointMaker'
import { useApplyAppearance, useLanguage } from './features/settings/useSettings'
import { ConflictColor } from './features/sync/ConflictColor'
import { SyncRunner } from './features/sync/SyncRunner'
import { TrashSweeper } from './features/trash/TrashSweeper'
import { UpdateDialog } from './features/updates/UpdateDialog'
import { UpdateRunner } from './features/updates/UpdateRunner'
import { WhatsNew } from './features/updates/WhatsNew'

export default function App() {
  useApplyAppearance()
  const labels = useLabels(useLanguage())
  return (
    <>
      {/* Outside the lock, so "back" also works on the lock screen. */}
      <AndroidBackButton />
      <AppLockGate labels={labels.lock}>
        <SyncRunner />
        <ConflictColor />
        <TrashSweeper />
        <RestorePointMaker />
        <WhatsNew labels={labels.settings.versions} />
        <UpdateRunner />
        <UpdateDialog labels={labels.settings.versions} />
        <NotesScreen labels={labels} />
      </AppLockGate>
    </>
  )
}
