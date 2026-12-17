import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { getTagColor } from './tagStyle'
import type { Tag } from './types'

export type TagFilterLabels = {
  // The button that opens the list of tags to filter by.
  filter: string
  // The name of that list.
  list: string
  // The button that stops filtering.
  clear: string
  remove: (name: string) => string
  // Said when no note has all the chosen tags.
  noResults: string
}

export type TagFilterProps = {
  tags: readonly Tag[]
  // The ids of the chosen tags, all of them existing ones.
  selected: readonly string[]
  labels: TagFilterLabels
  onToggle: (tagId: string) => void
  onClear: () => void
}

// Under the search box: the tags that filter the list. The chosen ones are shown as chips that can
// be taken off; the button opens the list of all the tags to choose from.
export function TagFilter({ tags, selected, labels, onToggle, onClear }: TagFilterProps) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  if (tags.length === 0) return null
  const chosen = selected
    .map((id) => tags.find((tag) => tag.id === id))
    .filter((tag): tag is Tag => tag !== undefined)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((current) => !current)}
        >
          {labels.filter}
        </Button>
        {chosen.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-surface-raised ps-2 pe-1 text-sm"
          >
            <span
              aria-hidden="true"
              style={{ backgroundColor: getTagColor(tag) }}
              className="size-3 shrink-0 rounded-full"
            />
            <span dir="auto" className="truncate">
              {tag.name}
            </span>
            <button
              type="button"
              aria-label={labels.remove(tag.name)}
              title={labels.remove(tag.name)}
              onClick={() => onToggle(tag.id)}
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </span>
        ))}
        {chosen.length > 0 ? (
          <Button variant="ghost" onClick={onClear}>
            {labels.clear}
          </Button>
        ) : null}
      </div>
      {open ? (
        <ul
          id={listId}
          aria-label={labels.list}
          className="flex max-h-48 flex-wrap gap-2 overflow-y-auto"
        >
          {tags.map((tag) => {
            const on = selected.includes(tag.id)
            return (
              <li key={tag.id} className="max-w-full">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(tag.id)}
                  className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-sm outline-none focus-visible:outline-2 focus-visible:outline-accent ${
                    on
                      ? 'border-accent bg-accent-soft'
                      : 'border-line bg-surface-raised hover:bg-accent-soft/60'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: getTagColor(tag) }}
                    className="size-3 shrink-0 rounded-full"
                  />
                  <span dir="auto" className="truncate">
                    {tag.name}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
