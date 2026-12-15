export type AboutLabels = {
  name: string
  // Written before the version number.
  version: string
  description: string
  offlineTitle: string
  offline: string
  syncTitle: string
  sync: string
}

export function AboutSection({ labels, version }: { labels: AboutLabels; version: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-2xl font-semibold">{labels.name}</p>
        <p className="text-sm text-ink-muted">
          {labels.version}{' '}
          <span dir="ltr" className="inline-block font-medium text-ink">
            {version}
          </span>
        </p>
        <p className="pt-2 text-sm">{labels.description}</p>
      </div>
      <dl className="divide-y divide-line rounded-xl border border-line bg-surface-raised">
        <div className="flex flex-col gap-0.5 px-4 py-3">
          <dt className="text-sm font-medium">{labels.offlineTitle}</dt>
          <dd className="text-sm text-ink-muted">{labels.offline}</dd>
        </div>
        <div className="flex flex-col gap-0.5 px-4 py-3">
          <dt className="text-sm font-medium">{labels.syncTitle}</dt>
          <dd className="text-sm text-ink-muted">{labels.sync}</dd>
        </div>
      </dl>
    </div>
  )
}
