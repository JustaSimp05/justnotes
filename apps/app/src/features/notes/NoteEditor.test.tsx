import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createNote } from './note'
import { NoteEditor } from './NoteEditor'

const labels = { titleLabel: 'Title', contentLabel: 'Content', deleteLabel: 'Delete' }

function renderEditor() {
  const onChange = vi.fn()
  const onDelete = vi.fn()
  const note = createNote({ title: 'Ideas', content: 'Buy milk' }, 1000, 'a')
  render(<NoteEditor note={note} onChange={onChange} onDelete={onDelete} {...labels} />)
  return { onChange, onDelete }
}

describe('NoteEditor', () => {
  it('shows the title and the content of the note', () => {
    renderEditor()
    expect(screen.getByLabelText('Title')).toHaveValue('Ideas')
    expect(screen.getByLabelText('Content')).toHaveValue('Buy milk')
  })

  it('reports both fields when the title changes', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor()
    await user.type(screen.getByLabelText('Title'), ' 2')
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Ideas 2', content: 'Buy milk' })
  })

  it('reports both fields when the content changes', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor()
    await user.type(screen.getByLabelText('Content'), '!')
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Ideas', content: 'Buy milk!' })
  })

  it('calls onDelete when the delete button is clicked', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderEditor()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })
})
