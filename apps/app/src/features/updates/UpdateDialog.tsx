import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ReleaseNotesView } from './ReleaseNotesView'
import { useUpdate } from './updateContext'
import type { VersionsLabels } from './WhatsNew'

// What the newer version brings, with the button to get it. Put it once, inside the app.
export function UpdateDialog({ labels }: { labels: VersionsLabels }) {
  const { store, state, release } = useUpdate()
  const open = state.dialogOpen && release !== null
  return (
    <Modal
      open={open}
      onClose={store.closeDialog}
      title={release ? labels.updateTitle(release.version) : ''}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeDialog}>
            {labels.later}
          </Button>
          <Button onClick={() => void store.install()}>{labels.update}</Button>
        </>
      }
    >
      <ReleaseNotesView notes={release?.notes ?? null} labels={labels} />
    </Modal>
  )
}
