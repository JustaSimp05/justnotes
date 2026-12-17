import { useEffect, useRef } from 'react'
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
  // Called when the shortcut is used, before the box takes the focus: on a small screen the box is
  // in a sidebar that has to be opened first.
  onShortcut?: () => void
}

export const SEARCH_SHORTCUT = 'Ctrl+F'

// The box to search the notes. Escape and the button empty it.
export function SearchBox({ value, labels, onChange, onShortcut }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null)
  const shortcut = useRef(onShortcut)
  useEffect(() => {
    shortcut.current = onShortcut
  })

  // Ctrl+F (Cmd+F on a Mac) goes to the box, instead of the search of the browser.
  useEffect(() => {
    let frame = 0
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      const plain = !event.altKey && !event.shiftKey
      if (event.defaultPrevented || !plain || !(event.ctrlKey || event.metaKey)) return
      if (event.key.toLowerCase() !== 'f') return
      // A dialog that is open has the focus: the box behind it is not for now.
      if (document.querySelector('[role="dialog"], dialog[open]')) return
      event.preventDefault()
      shortcut.current?.()
      // The sidebar needs a moment to show up before the box can take the focus.
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        input.current?.focus()
        input.current?.select()
      })
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      cancelAnimationFrame(frame)
    }
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && value !== '') {
      event.preventDefault()
      onChange('')
    }
  }

  return (
    <div className="relative">
      <input
        ref={input}
        type="search"
        role="searchbox"
        aria-label={labels.label}
        aria-keyshortcuts="Control+F Meta+F"
        title={`${labels.label} (${SEARCH_SHORTCUT})`}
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
