import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTag } from '../tags/tag'
import { createNote } from './note'
import { NoteSidebarList } from './NoteSidebarList'
import type { NoteSidebarListLabels } from './NoteSidebarList'

const labels: NoteSidebarListLabels = {
  untitled: 'Untitled',
  linkSubject: 'Link to a subject',
  share: 'Share',
  empty: 'No notes here',
  options: 'Note options',
  moreOptions: 'More options',
  moveToFolder: 'Move to folder',
  noFolder: 'No folder',
  unnamedFolder: 'Unnamed folder',
  select: 'Select',
  selectAll: 'Select all',
  cancelSelection: 'Cancel',
  selectedCount: (count) => `Selected: ${count}`,
  deleteSelectedMessage: (count) => `Notes that will go to the trash: ${count}`,
  conflict: 'In conflict',
  deleteNote: 'Delete note',
  exportMarkdown: 'Export to Markdown',
  exportPdf: 'Export to PDF',
  pin: 'Pin note',
  unpin: 'Unpin note',
  pinned: 'Pinned note',
  moveUp: 'Move up',
  moveDown: 'Move down',
}

const tags = ['one', 'two', 'three', 'four', 'five'].map((name, i) =>
  createTag({ name }, 1, `t${i}`),
)

function renderWith(tagIds: string[]) {
  const note = { ...createNote({ title: 'Ideas' }, 1, 'n1'), tagIds }
  render(
    <NoteSidebarList
      notes={[note]}
      folders={[]}
      selectedId={null}
      labels={labels}
      tags={tags}
      onSelect={vi.fn()}
      onMoveToFolder={vi.fn()}
      onDeleteNote={vi.fn()}
      onDropNoteOnNote={vi.fn()}
    />,
  )
  return within(screen.getByRole('listitem'))
}

describe('the tags in the list of notes', () => {
  it('shows nothing extra for a note without tags', () => {
    const item = renderWith([])
    expect(item.queryByText(/^\+/)).toBeNull()
  })

  it('shows the tags of the note, in its order', () => {
    const item = renderWith(['t2', 't0'])
    const text = item.getByRole('button', { name: /Ideas/ }).textContent
    expect(text?.indexOf('three')).toBeLessThan(text?.indexOf('one') ?? -1)
    expect(item.queryByText(/^\+/)).toBeNull()
  })

  it('shows three tags and counts the rest', () => {
    const item = renderWith(['t0', 't1', 't2', 't3', 't4'])
    expect(item.getByText('three')).toBeInTheDocument()
    expect(item.queryByText('four')).toBeNull()
    expect(item.getByText('+2')).toBeInTheDocument()
  })

  it('skips the tags that no longer exist', () => {
    const item = renderWith(['gone', 't1'])
    expect(item.getByText('two')).toBeInTheDocument()
    expect(item.queryByText(/^\+/)).toBeNull()
  })
})
