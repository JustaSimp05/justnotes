import { useSetting } from './useSettings'
import type { NoteListView, NoteSort } from './settings'

export type NotesSettingsLabels = {
  sortTitle: string
  sortDescription: string
  sorts: Record<NoteSort, { name: string; description: string }>
  viewTitle: string
  viewDescription: string
  views: Record<NoteListView, { name: string; description: string }>
}

const SORT_ORDER: NoteSort[] = ['edited', 'created', 'title']
const VIEW_ORDER: NoteListView[] = ['title', 'preview']

const optionStyles =
  'flex cursor-pointer items-start gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent-soft has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent'

type Option = { value: string; name: string; description: string }

function OptionList({
  title,
  name,
  options,
  value,
  onChange,
}: {
  title: string
  name: string
  options: Option[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={title}
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface-raised"
    >
      {options.map((option) => (
        <label key={option.value} className={optionStyles}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="mt-0.5 size-4 accent-accent"
          />
          <span className="flex flex-col">
            <span className="font-medium">{option.name}</span>
            <span className="text-xs text-ink-muted">{option.description}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

export function NotesSection({ labels }: { labels: NotesSettingsLabels }) {
  const [sort, setSort] = useSetting('noteSort')
  const [view, setView] = useSetting('noteListView')

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.sortTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.sortDescription}</p>
        </div>
        <OptionList
          title={labels.sortTitle}
          name="noteSort"
          options={SORT_ORDER.map((value) => ({ value, ...labels.sorts[value] }))}
          value={sort}
          onChange={(value) => {
            const choice = SORT_ORDER.find((item) => item === value)
            if (choice) setSort(choice)
          }}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold">{labels.viewTitle}</h3>
          <p className="text-sm text-ink-muted">{labels.viewDescription}</p>
        </div>
        <OptionList
          title={labels.viewTitle}
          name="noteListView"
          options={VIEW_ORDER.map((value) => ({ value, ...labels.views[value] }))}
          value={view}
          onChange={(value) => {
            const choice = VIEW_ORDER.find((item) => item === value)
            if (choice) setView(choice)
          }}
        />
      </section>
    </div>
  )
}
