import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { openLink } from '../editor/openLink'
import { ReleaseNotesView } from './ReleaseNotesView'
import { useUpdate } from './updateContext'
import type { VersionsLabels } from './WhatsNew'

// What the newer version brings, with the button to get it. Put it once, inside the app.
export function UpdateDialog({
  labels,
  onUpdate = (release) => openLink(release.pageUrl),
}: {
  labels: VersionsLabels
  // What the button does with the version. Until the app installs by itself, it opens the page
  // of the release.
  onUpdate?: (release: NonNullable<ReturnType<typeof useUpdate>['release']>) => void
}) {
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
          <Button
            onClick={() => {
              if (release) onUpdate(release)
              store.closeDialog()
            }}
          >
            {labels.update}
          </Button>
        </>
      }
    >
      <ReleaseNotesView notes={release?.notes ?? null} labels={labels} />
    </Modal>
  )
}
