import type { Note } from './types'

export type NoteListProps = {
  notes: Note[]
  selectedId?: string | null
  onSelect: (id: string) => void
  untitledLabel: string
  emptyLabel: string
}

export function NoteList({
  notes,
  selectedId = null,
  onSelect,
  untitledLabel,
  emptyLabel,
}: NoteListProps) {
  if (notes.length === 0) {
    return <p className="p-4 text-sm text-ink-muted">{emptyLabel}</p>
  }

  return (
    <ul className="flex flex-col gap-1 p-2">
      {notes.map((note) => {
        const selected = note.id === selectedId
        return (
          <li key={note.id}>
            <button
              type="button"
              aria-current={selected ? 'true' : undefined}
              onClick={() => onSelect(note.id)}
              className={`flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? 'bg-accent-soft' : ''}`}
            >
              <span className="truncate text-sm font-medium">{note.title || untitledLabel}</span>
              <span className="truncate text-xs text-ink-muted">{note.content}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
