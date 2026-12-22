import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNote } from './note'
import { notePreview } from './noteOrder'
import { NoteSidebarList } from './NoteSidebarList'
import type { NoteSidebarListProps } from './NoteSidebarList'
import type { Note } from './types'

// Counts how many times a preview is worked out, which happens once each time a row is drawn.
vi.mock('./noteOrder', async (importOriginal) => {
  const real = await importOriginal<typeof import('./noteOrder')>()
  return { ...real, notePreview: vi.fn(real.notePreview) }
})

const labels = new Proxy(
  {},
  { get: (_target, key) => String(key) },
) as NoteSidebarListProps['labels']

function list(notes: Note[], extra: Partial<NoteSidebarListProps> = {}) {
  return (
    <NoteSidebarList
      notes={notes}
      folders={[]}
      selectedId={null}
      labels={labels}
      preview={{ dateField: 'updatedAt', language: 'en' }}
      onSelect={() => {}}
      onMoveToFolder={() => {}}
      onDeleteNote={() => {}}
      onDropNoteOnNote={() => {}}
      {...extra}
    />
  )
}

// What the database gives after a change: new objects for every note, mostly with the same data.
const reread = (notes: Note[]) => notes.map((note) => ({ ...note, tagIds: [...note.tagIds] }))

const notes = ['One', 'Two', 'Three'].map((title, i) =>
  createNote({ title, content: `Body of ${title}` }, 1000, `n${i}`),
)

beforeEach(() => {
  vi.mocked(notePreview).mockClear()
})

describe('NoteSidebarList redraws', () => {
  it('draws again only the text of the note that changed', () => {
    const view = render(list(notes))
    expect(notePreview).toHaveBeenCalledTimes(3)
    vi.mocked(notePreview).mockClear()

    view.rerender(list(reread(notes)))
    expect(notePreview).not.toHaveBeenCalled()

    const [first, ...rest] = reread(notes)
    view.rerender(list([{ ...first, content: 'New body' }, ...rest]))
    expect(notePreview).toHaveBeenCalledTimes(1)
    expect(screen.getByText('New body')).toBeInTheDocument()
  })

  it('still shows what changes around a note: the pin and the search words', () => {
    const view = render(list(notes))
    view.rerender(list(reread(notes), { pinnedIds: new Set(['n1']) }))
    expect(screen.getByRole('img', { name: 'pinned' })).toBeInTheDocument()

    view.rerender(list(reread(notes), { highlight: ['body'] }))
    expect(screen.queryByRole('img', { name: 'pinned' })).not.toBeInTheDocument()
    expect(document.querySelectorAll('mark')).toHaveLength(3)
  })
})
