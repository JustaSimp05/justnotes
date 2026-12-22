import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { EDITOR_ACTIONS } from './editorActions'
import { RichTextEditor } from './RichTextEditor'

function renderEditor(content = '') {
  const onChange = vi.fn()
  render(
    <RichTextEditor
      content={content}
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  return { onChange, editorElement: screen.getByLabelText('Content') }
}

describe('EditorToolbar', () => {
  it('has a button for every editor action', () => {
    renderEditor()
    const toolbar = screen.getByRole('toolbar', { name: 'Formatting' })
    // One button per action, plus the search, the scan, the link, the table and the single math button.
    expect(toolbar.querySelectorAll('button')).toHaveLength(EDITOR_ACTIONS.length + 5)
    expect(screen.getByRole('button', { name: 'Scan text' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find in note' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Math' })).toBeInTheDocument()
    for (const action of EDITOR_ACTIONS) {
      expect(screen.getByRole('button', { name: action.id })).toBeInTheDocument()
    }
  })

  it('shows the keyboard shortcut in the tooltip', () => {
    renderEditor()
    expect(screen.getByRole('button', { name: 'bold' })).toHaveAttribute('title', 'bold (Ctrl+B)')
    expect(screen.getByRole('button', { name: 'horizontalRule' })).toHaveAttribute(
      'title',
      'horizontalRule',
    )
  })

  it('turns the current line into a heading', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('Plan')
    await user.click(editorElement)
    await user.click(screen.getByRole('button', { name: 'heading1' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Plan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'heading1' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts the three kinds of list from the buttons', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('Item')
    await user.click(editorElement)
    await user.click(screen.getByRole('button', { name: 'bulletList' }))
    expect(editorElement.querySelector('ul:not([data-type])')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'bulletList' }))
    await user.click(screen.getByRole('button', { name: 'orderedList' }))
    expect(editorElement.querySelector('ol')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'orderedList' }))
    await user.click(screen.getByRole('button', { name: 'taskList' }))
    expect(screen.getByRole('checkbox')).toBeInTheDocument()
  })

  it('reports the change made by a button', async () => {
    const user = userEvent.setup()
    const { editorElement, onChange } = renderEditor('Item')
    await user.click(editorElement)
    await user.click(screen.getByRole('button', { name: 'blockquote' }))
    expect(onChange).toHaveBeenCalled()
    expect(onChange.mock.lastCall?.[0]).toContain('blockquote')
  })

  it('disables undo until something changes and then enables it', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('Item')
    expect(screen.getByRole('button', { name: 'undo' })).toBeDisabled()
    await user.click(editorElement)
    await user.click(screen.getByRole('button', { name: 'heading2' }))
    expect(screen.getByRole('button', { name: 'undo' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'undo' }))
    expect(screen.queryByRole('heading')).toBeNull()
  })
})
