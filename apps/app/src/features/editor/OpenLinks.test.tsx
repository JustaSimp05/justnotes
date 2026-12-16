import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { serializeContent } from './content'
import * as openLinkModule from './openLink'
import { RichTextEditor } from './RichTextEditor'

vi.mock('./openLink', async (importOriginal) => {
  const original = await importOriginal<typeof import('./openLink')>()
  return { ...original, openLink: vi.fn(() => true) }
})

beforeEach(() => {
  vi.mocked(openLinkModule.openLink).mockClear()
})

function renderEditor(href: string) {
  render(
    <RichTextEditor
      content={serializeContent({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Go to ' },
              { type: 'text', text: 'the guide', marks: [{ type: 'link', attrs: { href } }] },
              { type: 'text', text: ' now' },
            ],
          },
        ],
      })}
      onChange={vi.fn()}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  return screen.getByLabelText('Content')
}

// jsdom does not move the editor selection by itself when the user clicks, so the selection is
// set directly and the editor is told about it.
function selectContents(node: Node) {
  act(() => {
    window.getSelection()?.selectAllChildren(node)
    document.dispatchEvent(new Event('selectionchange'))
  })
}

describe('opening links', () => {
  it('opens a link with a plain click or tap', async () => {
    const editor = renderEditor('https://example.com')
    await userEvent.click(editor.querySelector('a')!)
    expect(openLinkModule.openLink).toHaveBeenCalledWith('https://example.com')
  })

  it('opens it with Ctrl+click too', () => {
    const editor = renderEditor('https://example.com')
    fireEvent.click(editor.querySelector('a')!, { ctrlKey: true })
    expect(openLinkModule.openLink).toHaveBeenCalledWith('https://example.com')
  })

  it('does not open it when text is selected, so a word that is a link can be selected', async () => {
    const editor = renderEditor('https://example.com')
    act(() => editor.focus())
    selectContents(editor.querySelector('a')!)
    fireEvent.click(editor.querySelector('a')!)
    expect(openLinkModule.openLink).not.toHaveBeenCalled()
  })

  it('does not open it with Shift+click, which extends a selection', () => {
    const editor = renderEditor('https://example.com')
    fireEvent.click(editor.querySelector('a')!, { shiftKey: true })
    expect(openLinkModule.openLink).not.toHaveBeenCalled()
  })

  it('opens it with Cmd+click on a Mac', () => {
    const editor = renderEditor('https://example.com')
    fireEvent.click(editor.querySelector('a')!, { metaKey: true })
    expect(openLinkModule.openLink).toHaveBeenCalledWith('https://example.com')
  })

  it('does not open anything when Ctrl+click is on text that is not a link', () => {
    const editor = renderEditor('https://example.com')
    fireEvent.click(editor.querySelector('p')!, { ctrlKey: true })
    expect(openLinkModule.openLink).not.toHaveBeenCalled()
  })

  describe('from the dialog of the link', () => {
    async function openDialog(href: string) {
      const user = userEvent.setup()
      const editor = renderEditor(href)
      await user.click(editor)
      selectContents(editor.querySelector('a')!)
      await user.click(screen.getByRole('button', { name: 'Link' }))
      await screen.findByRole('dialog', { name: 'Edit link' })
      return user
    }

    it('has an "Open link" button', async () => {
      await openDialog('https://example.com')
      expect(screen.getByRole('button', { name: 'Open link' })).toBeInTheDocument()
    })

    it('opens the saved address of the link', async () => {
      const user = await openDialog('https://example.com')
      await user.click(screen.getByRole('button', { name: 'Open link' }))
      expect(openLinkModule.openLink).toHaveBeenCalledWith('https://example.com')
    })

    it('opens the saved address, not what was typed and not saved yet', async () => {
      const user = await openDialog('https://example.com')
      const field = screen.getByLabelText('Link address')
      await user.clear(field)
      await user.type(field, 'other.example.org')
      await user.click(screen.getByRole('button', { name: 'Open link' }))
      expect(openLinkModule.openLink).toHaveBeenCalledWith('https://example.com')
    })

    it('is not there when a new link is made', async () => {
      const user = userEvent.setup()
      const editor = renderEditor('https://example.com')
      await user.click(editor)
      await user.click(screen.getByRole('button', { name: 'Link' }))
      await screen.findByRole('dialog')
      expect(screen.queryByRole('button', { name: 'Open link' })).not.toBeInTheDocument()
    })
  })
})
