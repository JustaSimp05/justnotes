import { useIsDesktop } from '../settings/useIsDesktop'
import { useUpdate } from './updateContext'
import type { VersionsLabels } from './WhatsNew'

// On a phone: a small icon in the top bar, with a dot, only when there is a newer version.
export function UpdateIconButton({ labels }: { labels: VersionsLabels }) {
  const isDesktop = useIsDesktop()
  const { store, release } = useUpdate()
  if (isDesktop || release === null) return null
  const text = labels.updateAvailable(release.version)
  return (
    <button
      type="button"
      aria-label={text}
      title={text}
      onClick={store.openDialog}
      className="relative ms-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
      </svg>
      <span className="absolute end-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface" />
    </button>
  )
}
