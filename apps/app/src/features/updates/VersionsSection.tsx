import { APP_VERSION } from '../../appVersion'
import { useLanguage } from '../settings/useSettings'
import { ReleaseNotesView } from './ReleaseNotesView'
import type { VersionsLabels } from './WhatsNew'
import { Button } from '../../components/ui/Button'
import { useUpdate } from './updateContext'
import { useVersionHistory } from './useVersionHistory'

// The history of the versions that ran on this device, with what changed in each. It starts with
// the version the device was on when the history began, so older ones are not there.
export function VersionsSection({
  labels,
  version = APP_VERSION,
}: {
  labels: VersionsLabels
  version?: string
}) {
  const history = useVersionHistory()
  const language = useLanguage()
  const { store, state, release } = useUpdate()
  const status = state.checking
    ? labels.checking
    : release !== null
      ? labels.updateAvailable(release.version)
      : state.result?.status === 'current'
        ? labels.upToDate
        : state.result?.status === 'unavailable'
          ? labels.unavailable
          : null
  const date = (time: number) =>
    new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(time))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={state.checking} onClick={() => void store.refresh()}>
          {labels.checkNow}
        </Button>
        {release !== null ? <Button onClick={store.openDialog}>{labels.update}</Button> : null}
        <p role="status" className="text-sm text-ink-muted">
          {status}
        </p>
      </div>
      <p className="text-sm text-ink-muted">{labels.historyHint}</p>
      <ul className="flex flex-col gap-2">
        {(history ?? []).map((entry) => (
          <li key={entry.version}>
            <details
              open={entry.version === version}
              className="rounded-xl border border-line bg-surface-raised px-4 py-3"
            >
              <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-accent">
                <span dir="ltr">{entry.version}</span>
                {entry.version === version ? (
                  <span className="rounded bg-accent-soft px-1.5 text-xs">{labels.current}</span>
                ) : null}
                <span className="text-xs font-normal text-ink-muted">
                  {labels.installedOn(date(entry.firstRunAt))}
                </span>
              </summary>
              <div className="pt-3">
                <ReleaseNotesView notes={entry.notes} labels={labels} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  )
}
