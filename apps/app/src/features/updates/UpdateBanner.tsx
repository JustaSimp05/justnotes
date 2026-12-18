import { useIsDesktop } from '../settings/useIsDesktop'
import { useUpdate } from './updateContext'
import type { VersionsLabels } from './WhatsNew'

// On a computer: a thin bar at the top, like the one of Discord, that does not cover the notes.
// It is only there when there is a newer version, and the user can close it.
export function UpdateBanner({ labels }: { labels: VersionsLabels }) {
  const isDesktop = useIsDesktop()
  const { store, state, release } = useUpdate()
  if (!isDesktop || release === null || state.dismissed === release.version) return null
  if (state.installing !== null) {
    return (
      <div
        role="status"
        className="flex shrink-0 items-center justify-center bg-accent px-3 py-1 text-sm text-on-accent"
      >
        {labels.downloading(state.installing.percent)}
      </div>
    )
  }
  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-3 bg-accent px-3 py-1 text-sm text-on-accent"
    >
      <span>
        {state.installFailed ? labels.installFailed : labels.updateAvailable(release.version)}
      </span>
      <button
        type="button"
        onClick={() => void store.install()}
        className="rounded bg-on-accent/20 px-2 py-0.5 font-medium hover:bg-on-accent/30 focus-visible:outline-2 focus-visible:outline-on-accent"
      >
        {state.installFailed ? labels.retry : labels.update}
      </button>
      <button
        type="button"
        aria-label={labels.later}
        title={labels.later}
        onClick={store.dismiss}
        className="rounded px-1.5 hover:bg-on-accent/20 focus-visible:outline-2 focus-visible:outline-on-accent"
      >
        ×
      </button>
    </div>
  )
}
