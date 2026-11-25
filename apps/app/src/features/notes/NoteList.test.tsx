import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createNote } from './note'
import { NoteList } from './NoteList'

const labels = { untitledLabel: 'Untitled', emptyLabel: 'No notes yet' }

describe('NoteList', () => {
  it('shows the empty message when there are no notes', () => {
    render(<NoteList notes={[]} onSelect={() => {}} {...labels} />)
    expect(screen.getByText('No notes yet')).toBeInTheDocument()
  })

  it('shows one button per note with its title', () => {
    const notes = [
      createNote({ title: 'Ideas' }, 1000, 'a'),
      createNote({ title: 'Shopping' }, 2000, 'b'),
    ]
    render(<NoteList notes={notes} onSelect={() => {}} {...labels} />)
    expect(screen.getByRole('button', { name: /Ideas/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Shopping/ })).toBeInTheDocument()
  })

  it('uses the untitled label when a note has no title', () => {
    render(<NoteList notes={[createNote({}, 1000, 'a')]} onSelect={() => {}} {...labels} />)
    expect(screen.getByRole('button', { name: /Untitled/ })).toBeInTheDocument()
  })

  it('calls onSelect with the note id when a note is clicked', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const notes = [createNote({ title: 'Ideas' }, 1000, 'a')]
    render(<NoteList notes={notes} onSelect={onSelect} {...labels} />)
    await user.click(screen.getByRole('button', { name: /Ideas/ }))
    expect(onSelect).toHaveBeenCalledWith('a')
  })

  it('marks the selected note as current', () => {
    const notes = [
      createNote({ title: 'Ideas' }, 1000, 'a'),
      createNote({ title: 'Shopping' }, 2000, 'b'),
    ]
    render(<NoteList notes={notes} selectedId="b" onSelect={() => {}} {...labels} />)
    expect(screen.getByRole('button', { name: /Shopping/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: /Ideas/ })).not.toHaveAttribute('aria-current')
  })
})
