import { render, screen, waitFor } from '@testing-library/react'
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
  menuLabel: 'Note options',
}

function renderEditor(content = 'Buy milk') {
  const onChange = vi.fn()
  const onDelete = vi.fn()
  const menuItems = [
    { id: 'delete', label: 'Delete', danger: true, onSelect: onDelete },
    { id: 'other', label: 'Other', onSelect: vi.fn() },
  ]
  const note = createNote({ title: 'Ideas', content }, 1000, 'a')
  render(<NoteEditor note={note} onChange={onChange} menuItems={menuItems} {...labels} />)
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

  it('has the options of the note in a menu next to the title, and no other buttons under it', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderEditor()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Note options' })
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
    await user.click(button)
    expect(screen.getByRole('menuitem', { name: 'Other' })).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('shows what has to be told about the options under the title', () => {
    const note = createNote({ title: 'Ideas', content: 'x' }, 1000, 'a')
    render(
      <NoteEditor note={note} onChange={vi.fn()} menuItems={[]} status="Exporting…" {...labels} />,
    )
    expect(screen.getByText('Exporting…')).toBeInTheDocument()
  })
})

describe('NoteEditor with changes that come from another device', () => {
  const props = { menuItems: [], ...labels }

  function content(value: string) {
    return JSON.stringify({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }],
    })
  }

  function mount(note = createNote({ title: 'Ideas', content: content('Buy milk') }, 1000, 'a')) {
    const onChange = vi.fn()
    const view = render(<NoteEditor note={note} onChange={onChange} {...props} />)
    const arrives = (next: Partial<typeof note>) =>
      view.rerender(<NoteEditor note={{ ...note, ...next }} onChange={onChange} {...props} />)
    return { onChange, arrives }
  }

  it('shows a title that was changed on another device', async () => {
    const { arrives, onChange } = mount()
    arrives({ title: 'Ideas for the trip', updatedAt: 2000 })
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Ideas for the trip'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows a text that was changed on another device', async () => {
    const { arrives } = mount()
    arrives({ content: content('Buy bread'), updatedAt: 2000 })
    await waitFor(() => expect(screen.getByLabelText('Content')).toHaveTextContent('Buy bread'))
  })

  it('does not bring back the old text when the title is edited after a change from outside', async () => {
    const user = userEvent.setup()
    const { arrives, onChange } = mount()
    arrives({ content: content('Buy bread'), updatedAt: 2000 })
    await waitFor(() => expect(screen.getByLabelText('Content')).toHaveTextContent('Buy bread'))

    await user.type(screen.getByLabelText('Title'), '!')

    expect(onChange).toHaveBeenLastCalledWith({
      title: 'Ideas!',
      content: content('Buy bread'),
    })
  })

  it('does not erase the title while it is typed and the note is a step behind', async () => {
    const user = userEvent.setup()
    const note = createNote({ title: '', content: content('x') }, 1000, 'a')
    const { arrives } = mount(note)
    await user.type(screen.getByLabelText('Title'), 'abc')

    arrives({ title: 'a' })
    arrives({ title: 'ab' })

    expect(screen.getByLabelText('Title')).toHaveValue('abc')
  })
})
