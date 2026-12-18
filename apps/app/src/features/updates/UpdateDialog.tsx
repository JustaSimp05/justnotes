import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ReleaseNotesView } from './ReleaseNotesView'
import { useUpdate } from './updateContext'
import type { VersionsLabels } from './WhatsNew'

// What the newer version brings, with the button to get it. Put it once, inside the app.
export function UpdateDialog({ labels }: { labels: VersionsLabels }) {
  const { store, state, release } = useUpdate()
  const open = state.dialogOpen && release !== null
  const busy = state.installing !== null
  const problem = state.needsInstallPermission
    ? labels.installNeedsPermission
    : state.installFailed
      ? labels.installFailed
      : null
  return (
    <Modal
      open={open}
      onClose={store.closeDialog}
      title={release ? labels.updateTitle(release.version) : ''}
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={store.closeDialog}>
            {labels.later}
          </Button>
          <Button disabled={busy} onClick={() => void store.install()}>
            {labels.update}
          </Button>
        </>
      }
    >
      {state.installing !== null ? (
        <p role="status" className="pb-3 text-sm font-medium">
          {labels.downloading(state.installing.percent)}
        </p>
      ) : null}
      {problem !== null ? (
        <p role="alert" className="pb-3 text-sm font-medium text-accent">
          {problem}
        </p>
      ) : null}
      <ReleaseNotesView notes={release?.notes ?? null} labels={labels} />
    </Modal>
  )
}
