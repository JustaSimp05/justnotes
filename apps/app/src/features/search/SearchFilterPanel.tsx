import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { activeFilterCount, noFilters } from './filters'
import type { DateField, DatePreset, SearchFilters } from './filters'

export type SearchFilterLabels = {
  // The button that opens the filters, and the name of the panel.
  button: string
  panel: string
  inFolder: string
  // Said under "only in this folder" when no folder is open.
  inFolderHint: string
  titleOnly: string
  withImages: string
  pinnedOnly: string
  dateField: string
  fieldUpdated: string
  fieldCreated: string
  period: string
  anyTime: string
  today: string
  week: string
  month: string
  custom: string
  from: string
  to: string
  clear: string
}

export type SearchFilterPanelProps = {
  filters: SearchFilters
  onChange: (filters: SearchFilters) => void
  // Whether a folder is open: "only in this folder" needs one.
  hasOpenFolder: boolean
  labels: SearchFilterLabels
}

const checkboxStyles = 'size-5 shrink-0 accent-[var(--color-accent)]'
const fieldStyles =
  'h-10 w-full rounded-lg border border-line bg-surface-raised px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

// Under the search box: a button that opens the filters of the search. The button tells how many
// filters are on, so they are not forgotten when the panel is closed.
export function SearchFilterPanel({
  filters,
  onChange,
  hasOpenFolder,
  labels,
}: SearchFilterPanelProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const count = activeFilterCount(filters, hasOpenFolder)
  const change = (changes: Partial<SearchFilters>) => onChange({ ...filters, ...changes })

  function toggle(key: 'inFolder' | 'titleOnly' | 'withImages' | 'pinnedOnly', text: string) {
    return (
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          className={checkboxStyles}
          checked={filters[key]}
          disabled={key === 'inFolder' && !hasOpenFolder}
          onChange={(event) => change({ [key]: event.target.checked })}
        />
        {text}
      </label>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {count > 0 ? `${labels.button} (${count})` : labels.button}
      </Button>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={labels.panel}
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-raised p-3"
        >
          <div className="flex flex-col gap-1">
            {toggle('inFolder', labels.inFolder)}
            {hasOpenFolder ? null : (
              <p className="ps-8 text-xs text-ink-muted">{labels.inFolderHint}</p>
            )}
          </div>
          {toggle('titleOnly', labels.titleOnly)}
          {toggle('withImages', labels.withImages)}
          {toggle('pinnedOnly', labels.pinnedOnly)}

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {labels.dateField}
            <select
              className={fieldStyles}
              value={filters.dateField}
              onChange={(event) => change({ dateField: event.target.value as DateField })}
            >
              <option value="updatedAt">{labels.fieldUpdated}</option>
              <option value="createdAt">{labels.fieldCreated}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {labels.period}
            <select
              className={fieldStyles}
              value={filters.datePreset}
              onChange={(event) => change({ datePreset: event.target.value as DatePreset })}
            >
              <option value="any">{labels.anyTime}</option>
              <option value="today">{labels.today}</option>
              <option value="week">{labels.week}</option>
              <option value="month">{labels.month}</option>
              <option value="custom">{labels.custom}</option>
            </select>
          </label>
          {filters.datePreset === 'custom' ? (
            <div className="flex flex-wrap gap-3">
              <label className="flex min-w-32 flex-1 flex-col gap-1.5 text-sm font-medium">
                {labels.from}
                <input
                  type="date"
                  className={fieldStyles}
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(event) => change({ from: event.target.value })}
                />
              </label>
              <label className="flex min-w-32 flex-1 flex-col gap-1.5 text-sm font-medium">
                {labels.to}
                <input
                  type="date"
                  className={fieldStyles}
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(event) => change({ to: event.target.value })}
                />
              </label>
            </div>
          ) : null}

          <Button variant="ghost" disabled={count === 0} onClick={() => onChange(noFilters)}>
            {labels.clear}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
