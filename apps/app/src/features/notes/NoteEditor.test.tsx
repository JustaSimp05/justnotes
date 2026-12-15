import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { contentToPlainText, parseContent } from '../editor/content'
import { createNote } from './note'
import { NoteEditor } from './NoteEditor'

const labels = {
  titleLabel: 'Title',
  contentLabel: 'Content',
  toolbarLabels,
  mathLabels,
  deleteLabel: 'Delete',
}

function renderEditor(content = 'Buy milk') {
  const onChange = vi.fn()
  const onDelete = vi.fn()
  const note = createNote({ title: 'Ideas', content }, 1000, 'a')
  render(<NoteEditor note={note} onChange={onChange} onDelete={onDelete} {...labels} />)
  return { onChange, onDelete }
}

describe('NoteEditor', () => {
  it('shows the title and the content of the note', () => {
    renderEditor()
    expect(screen.getByLabelText('Title')).toHaveValue('Ideas')
    expect(screen.getByLabelText('Content')).toHaveTextContent('Buy milk')
  })

  it('reports both fields when the title changes', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor()
    await user.type(screen.getByLabelText('Title'), ' 2')
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Ideas 2', content: 'Buy milk' })
  })

  it('reports the content as editor JSON when the content changes', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor('')
    await user.type(screen.getByLabelText('Content'), 'Hi')
    const reported = onChange.mock.lastCall?.[0]
    expect(reported?.title).toBe('Ideas')
    expect(parseContent(reported?.content ?? '').type).toBe('doc')
    expect(contentToPlainText(reported?.content ?? '')).toBe('Hi')
  })

  it('keeps old plain text notes unchanged until the content is edited', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor()
    await user.type(screen.getByLabelText('Title'), '!')
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Ideas!', content: 'Buy milk' })
  })

  it('calls onDelete when the delete button is clicked', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderEditor()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })
})
