import { useEffect } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { APP_VERSION } from '../../appVersion'
import { notesFor } from './changelog'
import { BUNDLED_RELEASES } from './changelogSource'
import { markAnnounced, registerCurrentVersion } from './operations'
import { ReleaseNotesView } from './ReleaseNotesView'
import type { ReleaseNotesLabels } from './ReleaseNotesView'
import { useVersionHistory } from './useVersionHistory'

export type VersionsLabels = ReleaseNotesLabels & {
  whatsNewTitle: (version: string) => string
  close: string
  // Under the title of the list of versions in the settings.
  historyHint: string
  current: string
  installedOn: (date: string) => string
  // The bar, the icon and the window of a newer version.
  updateAvailable: (version: string) => string
  updateTitle: (version: string) => string
  update: string
  later: string
  // While the update downloads: with the percent when it is known.
  downloading: (percent: number | null) => string
  installFailed: string
  // On the phone, when Android asks to allow the app to install apps.
  installNeedsPermission: string
  retry: string
  // The button of the settings that looks for a newer version, and what it says after.
  checkNow: string
  checking: string
  upToDate: string
  unavailable: string
}

// Writes down the version that is running and, the first time after an update, tells the user what
// is new in it. Shows nothing on a fresh install. Put it once, inside the app.
export function WhatsNew({
  labels,
  version = APP_VERSION,
}: {
  labels: VersionsLabels
  version?: string
}) {
  const history = useVersionHistory()

  useEffect(() => {
    void registerCurrentVersion(version, notesFor(BUNDLED_RELEASES, version))
  }, [version])

  const pending = history?.find((entry) => entry.version === version && !entry.announced)

  return (
    <Modal
      open={pending !== undefined}
      onClose={() => void markAnnounced(version)}
      title={labels.whatsNewTitle(version)}
      footer={<Button onClick={() => void markAnnounced(version)}>{labels.close}</Button>}
    >
      <ReleaseNotesView notes={pending?.notes ?? null} labels={labels} />
    </Modal>
  )
}
