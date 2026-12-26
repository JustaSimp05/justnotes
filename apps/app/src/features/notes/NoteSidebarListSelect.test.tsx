import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { NoteSidebarList } from './NoteSidebarList'
import type { Note } from './types'

const note = (id: string): Note => ({
  id,
  title: `Note ${id}`,
  content: '',
  folderId: null,
  tagIds: [],
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
})

const labels = {
  ...en.noteList,
  empty: 'Empty',
  linkSubject: en.subjectLink.menu,
  share: 'Share',
  exportMarkdown: 'md',
  exportPdf: 'pdf',
}

function setup() {
  const calls = { move: vi.fn(), remove: vi.fn(), link: vi.fn(), open: vi.fn() }
  render(
    <NoteSidebarList
      notes={[note('a'), note('b'), note('c')]}
      folders={[]}
      selectedId={null}
      labels={labels}
      onSelect={calls.open}
      onMoveToFolder={calls.move}
      onDeleteNote={() => {}}
      onDeleteNotes={calls.remove}
      onLinkSubjects={calls.link}
      onDropNoteOnNote={() => {}}
    />,
  )
  return { ...calls, user: userEvent.setup() }
}

const row = (id: string) => screen.getByRole('button', { name: new RegExp(`Note ${id}`) })

describe('selecting several notes', () => {
  it('marks notes instead of opening them, and acts on all of them', async () => {
    const { user, open, move, link, remove } = setup()
    await user.click(screen.getByRole('button', { name: labels.select }))
    await user.click(row('a'))
    await user.click(row('c'))
    expect(open).not.toHaveBeenCalled()
    expect(row('a')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(labels.selectedCount(2))

    await user.click(screen.getByRole('button', { name: labels.linkSubject }))
    expect(link).toHaveBeenLastCalledWith(['a', 'c'])
    await user.click(screen.getByRole('button', { name: labels.deleteNote }))
    expect(remove).toHaveBeenLastCalledWith(['a', 'c'])

    await user.click(screen.getByRole('button', { name: labels.moveToFolder }))
    await user.click(screen.getByRole('menuitem', { name: labels.noFolder }))
    expect(move.mock.calls).toEqual([
      ['a', null],
      ['c', null],
    ])
    // Moving ends the selection.
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('selects all, and can be left without doing anything', async () => {
    const { user, open } = setup()
    await user.click(screen.getByRole('button', { name: labels.select }))
    await user.click(screen.getByRole('button', { name: labels.selectAll }))
    expect(screen.getByRole('status')).toHaveTextContent(labels.selectedCount(3))
    await user.click(screen.getByRole('button', { name: labels.cancelSelection }))
    await user.click(row('a'))
    expect(open).toHaveBeenCalledWith('a')
  })
})
