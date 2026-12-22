import type { SubjectGroup } from './subjectGroups'
import { findChoice } from './subjectGroups'

export type SubjectFilterLabels = {
  // The name of the list, and its option that shows every note.
  filter: string
  all: string
  // Said when the subject has no notes.
  noResults: string
}

// Under the search box: the subject whose notes are shown. Without subjects it is not there.
export function SubjectFilter({
  groups,
  selected,
  labels,
  onChange,
}: {
  groups: readonly SubjectGroup[]
  selected: string | null
  labels: SubjectFilterLabels
  onChange: (subjectId: string | null) => void
}) {
  if (groups.length === 0) return null
  return (
    <select
      aria-label={labels.filter}
      value={findChoice(groups, selected)?.id ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
      className="w-full rounded-lg border border-line bg-surface-raised px-2 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent"
    >
      <option value="">{labels.all}</option>
      {groups.map((group) => (
        <optgroup key={group.scheduleId} label={group.scheduleName}>
          {group.subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
