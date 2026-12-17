import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { tagFilterLabels } from '../../test/tagFilterLabels'
import { createTag } from './tag'
import { TagFilter } from './TagFilter'

const travel = createTag({ name: 'Travel', color: '#22c55e' }, 1, 't1')
const work = createTag({ name: 'Work' }, 1, 't2')

function setup(selected: string[] = [], tags = [travel, work]) {
  const onToggle = vi.fn()
  const onClear = vi.fn()
  render(
    <TagFilter
      tags={tags}
      selected={selected}
      labels={tagFilterLabels}
      onToggle={onToggle}
      onClear={onClear}
    />,
  )
  return { onToggle, onClear, user: userEvent.setup() }
}

describe('TagFilter', () => {
  it('shows nothing while there are no tags', () => {
    setup([], [])
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('opens and closes the list of tags with its button', async () => {
    const { user } = setup()
    const button = screen.getByRole('button', { name: 'Filter by tag' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('list', { name: 'Tags to filter by' })).toBeNull()
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('list', { name: 'Tags to filter by' })).toBeInTheDocument()
    await user.click(button)
    expect(screen.queryByRole('list', { name: 'Tags to filter by' })).toBeNull()
  })

  it('shows every tag as a toggle that says whether it is chosen', async () => {
    const { user, onToggle } = setup(['t2'])
    await user.click(screen.getByRole('button', { name: 'Filter by tag' }))
    expect(screen.getByRole('button', { name: 'Travel' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Work' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Travel' }))
    expect(onToggle).toHaveBeenCalledWith('t1')
  })

  it('shows the chosen tags as chips that can be taken off, and a button to clear them all', async () => {
    const { user, onToggle, onClear } = setup(['t1'])
    expect(screen.getByText('Travel')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop filtering by Travel' }))
    expect(onToggle).toHaveBeenCalledWith('t1')
    await user.click(screen.getByRole('button', { name: 'Clear the filter' }))
    expect(onClear).toHaveBeenCalledOnce()
  })

  it('has no clear button when nothing is chosen', () => {
    setup()
    expect(screen.queryByRole('button', { name: 'Clear the filter' })).toBeNull()
  })
})
