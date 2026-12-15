import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { SettingsProvider } from '../settings/SettingsProvider'
import { createSettingsStore } from '../settings/settingsStore'
import { RichTextEditor } from './RichTextEditor'

function renderEditor(overrides: Record<string, string>) {
  const data = new Map<string, string>()
  const store = createSettingsStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  })
  if (Object.keys(overrides).length > 0) store.set('shortcuts', overrides)
  const onChange = vi.fn()
  render(
    <SettingsProvider store={store}>
      <RichTextEditor
        content=""
        onChange={onChange}
        label="Content"
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
      />
    </SettingsProvider>,
  )
  return { editor: screen.getByLabelText('Content'), store }
}

describe('changed keyboard shortcuts in the editor', () => {
  it('still uses the default shortcut when nothing was changed', async () => {
    const user = userEvent.setup()
    const { editor } = renderEditor({})
    await user.click(editor)
    await user.keyboard('{Control>}b{/Control}hi')
    expect(editor.querySelector('strong')).toHaveTextContent('hi')
  })

  it('runs the action with the new shortcut', async () => {
    const user = userEvent.setup()
    const { editor } = renderEditor({ bold: 'Ctrl+Alt+J' })
    await user.click(editor)
    await user.keyboard('{Control>}{Alt>}j{/Alt}{/Control}hi')
    expect(editor.querySelector('strong')).toHaveTextContent('hi')
  })

  it('does nothing with the old shortcut of a changed action', async () => {
    const user = userEvent.setup()
    const { editor } = renderEditor({ bold: 'Ctrl+Alt+J' })
    await user.click(editor)
    await user.keyboard('{Control>}b{/Control}hi')
    expect(editor.querySelector('strong')).toBeNull()
  })

  it('lets another action take the shortcut that was freed', async () => {
    const user = userEvent.setup()
    const { editor } = renderEditor({ bold: 'Ctrl+Alt+J', italic: 'Ctrl+B' })
    await user.click(editor)
    await user.keyboard('{Control>}b{/Control}hi')
    expect(editor.querySelector('em')).toHaveTextContent('hi')
    expect(editor.querySelector('strong')).toBeNull()
  })

  it('opens the link dialog with a new link shortcut and not with the old one', async () => {
    const user = userEvent.setup()
    const { editor } = renderEditor({ link: 'Ctrl+Alt+L' })
    await user.click(editor)
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.queryByRole('dialog', { name: 'Insert link' })).not.toBeInTheDocument()
    await user.keyboard('{Control>}{Alt>}l{/Alt}{/Control}')
    expect(await screen.findByRole('dialog', { name: 'Insert link' })).toBeInTheDocument()
  })

  it('shows the new shortcut in the tooltip of the button', () => {
    renderEditor({ bold: 'Ctrl+Alt+J', link: 'Ctrl+Alt+L' })
    expect(screen.getByRole('button', { name: 'bold' })).toHaveAttribute(
      'title',
      'bold (Ctrl+Alt+J)',
    )
    expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute(
      'title',
      'Link (Ctrl+Alt+L)',
    )
  })
})
