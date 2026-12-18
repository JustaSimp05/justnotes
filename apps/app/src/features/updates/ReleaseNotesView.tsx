import type { ReactNode } from 'react'
import type { ReleaseNotes } from './changelog'

export type ReleaseNotesLabels = {
  // The names of the groups of the changelog. A group with another name shows it as it is written.
  groups: Record<string, string>
  noNotes: string
}

// `code` between backticks is shown as code; everything else is plain text.
function inline(text: string): ReactNode[] {
  return text.split(/`([^`]+)`/).map((part, index) =>
    index % 2 === 1 ? (
      <code key={index} dir="ltr" className="rounded bg-line px-1 py-0.5 text-[0.9em]">
        {part}
      </code>
    ) : (
      part
    ),
  )
}

// What changed in a version: its groups (Added, Fixed...) with their items.
export function ReleaseNotesView({
  notes,
  labels,
}: {
  notes: ReleaseNotes | null
  labels: ReleaseNotesLabels
}) {
  const groups = notes?.groups.filter((group) => group.items.length > 0) ?? []
  if (groups.length === 0) return <p className="text-sm text-ink-muted">{labels.noNotes}</p>
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-1.5">
          <h3 className="text-sm font-semibold">
            {labels.groups[group.title.toLowerCase()] ?? group.title}
          </h3>
          <ul className="list-disc space-y-1.5 ps-5 text-sm">
            {group.items.map((item, index) => (
              <li key={index} dir="auto">
                {inline(item)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
