import type { KeyboardEvent } from 'react'

export type SearchLabels = {
  // The name of the box, for screen readers, and what it shows while it is empty.
  label: string
  placeholder: string
  // The button that empties the box.
  clear: string
  // The title of the list while there is a search.
  results: string
  // Said when no note has what was typed.
  noResults: string
}

export type SearchBoxProps = {
  value: string
  labels: SearchLabels
  onChange: (value: string) => void
}

// The box to search the notes. Escape and the button empty it.
export function SearchBox({ value, labels, onChange }: SearchBoxProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && value !== '') {
      event.preventDefault()
      onChange('')
    }
  }

  return (
    <div className="relative">
      <input
        type="search"
        role="searchbox"
        aria-label={labels.label}
        placeholder={labels.placeholder}
        value={value}
        autoComplete="off"
        spellCheck={false}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        className="h-10 w-full appearance-none rounded-lg border border-line bg-surface-raised ps-3 pe-9 text-base text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== '' ? (
        <button
          type="button"
          aria-label={labels.clear}
          onClick={() => onChange('')}
          className="absolute end-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">✕</span>
        </button>
      ) : null}
    </div>
  )
}
