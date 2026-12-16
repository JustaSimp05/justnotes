import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { serializeContent } from './content'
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
  return screen.getByLabelText('Content')
}

// jsdom does not move the editor selection by itself when the user selects with the mouse,
// so the selection is set directly and the editor is told about it.
function selectContents(node: Node) {
  act(() => {
    window.getSelection()?.selectAllChildren(node)
    document.dispatchEvent(new Event('selectionchange'))
  })
}

function storedWithLink(text: string, href: string) {
  return serializeContent({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Go to ' },
          { type: 'text', text, marks: [{ type: 'link', attrs: { href } }] },
          { type: 'text', text: ' now' },
        ],
      },
    ],
  })
}

describe('link button', () => {
  it('is in the toolbar and shows its shortcut in the tooltip', () => {
    renderEditor()
    expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('title', 'Link (Ctrl+K)')
    expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('asks for the address and the text, and writes the link', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.click(screen.getByRole('button', { name: 'Link' }))

    expect(await screen.findByRole('dialog', { name: 'Insert link' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove link' })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Link address'), 'example.com')
    await user.type(screen.getByLabelText('Link text'), 'the site')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const link = editor.querySelector('a')
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveTextContent('the site')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the address as the text when no text is given', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.click(screen.getByRole('button', { name: 'Link' }))
    await user.type(await screen.findByLabelText('Link address'), 'https://example.com{Enter}')
    expect(editor.querySelector('a')).toHaveTextContent('https://example.com')
  })

  it('warns when the address is not valid and does not close', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.click(screen.getByRole('button', { name: 'Link' }))
    await user.type(await screen.findByLabelText('Link address'), 'javascript:alert(1)')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Type a valid address')
    expect(screen.getByRole('dialog', { name: 'Insert link' })).toBeInTheDocument()
    expect(editor.querySelector('a')).toBeNull()

    await user.type(screen.getByLabelText('Link address'), '{Backspace>19/}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not write anything when the dialog is cancelled', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.click(screen.getByRole('button', { name: 'Link' }))
    await user.type(await screen.findByLabelText('Link address'), 'example.com')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(editor.querySelector('a')).toBeNull()
  })

  it('opens with Ctrl+K', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.keyboard('{Control>}k{/Control}')
    expect(await screen.findByRole('dialog', { name: 'Insert link' })).toBeInTheDocument()
  })

  it('links the selected text without asking for text', async () => {
    const user = userEvent.setup()
    const editor = renderEditor(
      serializeContent({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'select me' }] }],
      }),
    )
    await user.click(editor)
    selectContents(editor.querySelector('p')!)
    await user.click(screen.getByRole('button', { name: 'Link' }))
    expect(await screen.findByLabelText('Link address')).toBeInTheDocument()
    expect(screen.queryByLabelText('Link text')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Link address'), 'example.com{Enter}')
    expect(editor.querySelector('a')).toHaveTextContent('select me')
    expect(editor.querySelector('a')).toHaveAttribute('href', 'https://example.com')
  })

  it('edits and removes a link that is already there', async () => {
    const user = userEvent.setup()
    const editor = renderEditor(storedWithLink('the guide', 'https://old.example.com'))
    await user.click(editor)
    selectContents(editor.querySelector('a')!)
    expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Link' }))

    expect(await screen.findByRole('dialog', { name: 'Edit link' })).toBeInTheDocument()
    expect(screen.getByLabelText('Link address')).toHaveValue('https://old.example.com')
    expect(screen.queryByLabelText('Link text')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Link address'))
    await user.type(screen.getByLabelText('Link address'), 'new.example.com{Enter}')
    expect(editor.querySelector('a')).toHaveAttribute('href', 'https://new.example.com')

    await user.click(editor)
    selectContents(editor.querySelector('a')!)
    await user.click(screen.getByRole('button', { name: 'Link' }))
    await user.click(await screen.findByRole('button', { name: 'Remove link' }))
    expect(editor.querySelector('a')).toBeNull()
    expect(editor).toHaveTextContent('the guide')
  })
})
