import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useSync } from './useSync'

export type SyncLabels = {
  title: string
  syncNow: string
  status: {
    idle: string
    syncing: string
    offline: string
    // The session is not valid any more.
    auth: string
    error: string
  }
  lastSync: (time: string) => string
  held: (count: number) => string
  heldHint: string
  // Asked when the device has notes of another account.
  choose: {
    title: string
    description: (email: string) => string
    accept: string
    decline: string
  }
  declinedHint: (email: string) => string
}

function formatTime(milliseconds: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(milliseconds),
  )
}

export function SyncPanel({ labels, email }: { labels: SyncLabels; email: string }) {
  const { snapshot, engine } = useSync()
  const [busy, setBusy] = useState(false)
  const { status } = snapshot

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  // Before the first round there is nothing to say, and without accounts nothing to sync.
  if (status === 'off') return null

  if (status === 'needs-choice') {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-raised p-4">
        <h4 className="text-sm font-semibold">{labels.choose.title}</h4>
        <p className="text-sm text-ink-muted">{labels.choose.description(email)}</p>
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void run(engine.acceptLink)}>
            {labels.choose.accept}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void run(engine.declineLink)}>
            {labels.choose.decline}
          </Button>
        </div>
      </div>
    )
  }

  if (status === 'declined') {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-raised p-4">
        <p className="text-sm text-ink-muted">{labels.declinedHint(email)}</p>
        <div>
          <Button variant="secondary" disabled={busy} onClick={() => void run(engine.acceptLink)}>
            {labels.choose.accept}
          </Button>
        </div>
      </div>
    )
  }

  const message = labels.status[status]
  const isProblem = status === 'auth' || status === 'error'

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-raised p-4">
      <h4 className="text-sm font-semibold">{labels.title}</h4>
      <p role="status" className={`text-sm ${isProblem ? 'text-accent' : 'text-ink'}`}>
        {message}
      </p>
      {snapshot.lastSyncAt !== null ? (
        <p className="text-xs text-ink-muted">{labels.lastSync(formatTime(snapshot.lastSyncAt))}</p>
      ) : null}
      {snapshot.held > 0 ? (
        <div className="flex flex-col gap-1 rounded-lg bg-accent-soft px-3 py-2">
          <p className="text-sm font-medium">{labels.held(snapshot.held)}</p>
          <p className="text-xs text-ink-muted">{labels.heldHint}</p>
        </div>
      ) : null}
      <div>
        <Button
          variant="secondary"
          disabled={busy || status === 'syncing'}
          onClick={() => void run(engine.syncNow)}
        >
          {labels.syncNow}
        </Button>
      </div>
    </div>
  )
}
