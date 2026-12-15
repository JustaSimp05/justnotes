import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { RichTextEditor } from './RichTextEditor'

function renderEditor() {
  render(
    <RichTextEditor
      content=""
      onChange={vi.fn()}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  return screen.getByLabelText('Content')
}

function pasteText(editorElement: HTMLElement, text: string, shiftKey = false) {
  if (shiftKey) fireEvent.keyDown(editorElement, { key: 'Shift', shiftKey: true })
  fireEvent.paste(editorElement, {
    clipboardData: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
      types: ['text/plain'],
      files: [],
      items: [],
    },
  })
}

describe('pasting markdown', () => {
  it('turns headings, bold and italic into formatted text', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, '## Step 1\n\nThis is **bold**, *italic* and ~~gone~~.')
    expect(editor.querySelector('h2')).toHaveTextContent('Step 1')
    expect(editor.querySelector('strong')).toHaveTextContent('bold')
    expect(editor.querySelector('em')).toHaveTextContent('italic')
    expect(editor.querySelector('s')).toHaveTextContent('gone')
    expect(editor).not.toHaveTextContent('##')
    expect(editor).not.toHaveTextContent('**')
  })

  it('turns lists into lists', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, '- apples\n- pears\n\n1. first\n2. second')
    expect([...editor.querySelectorAll('ul > li')].map((li) => li.textContent)).toEqual([
      'apples',
      'pears',
    ])
    expect([...editor.querySelectorAll('ol > li')].map((li) => li.textContent)).toEqual([
      'first',
      'second',
    ])
  })

  it('turns task lists, quotes, code blocks and separators', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, '- [ ] todo\n- [x] done\n\n> wise words\n\n```\nlet a = 1\n```\n\n---\n\nend')
    expect(editor.querySelectorAll('ul[data-type="taskList"] > li')).toHaveLength(2)
    expect(editor.querySelector('blockquote')).toHaveTextContent('wise words')
    expect(editor.querySelector('pre code')).toHaveTextContent('let a = 1')
    expect(editor.querySelector('hr')).not.toBeNull()
  })

  it('turns links and inline code', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, 'See [the site](https://example.com) and `npm run dev`.')
    expect(editor.querySelector('a')).toHaveAttribute('href', 'https://example.com')
    expect(editor.querySelector('code')).toHaveTextContent('npm run dev')
  })

  it('does not open a pasted link when it is clicked', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, 'See [the site](https://example.com) now')
    await user.click(editor.querySelector('a')!)
    expect(open).not.toHaveBeenCalled()
    open.mockRestore()
  })

  it('keeps the line breaks of a paragraph', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, '**Title**\nline one\nline two')
    expect(editor.querySelectorAll('br').length).toBeGreaterThanOrEqual(2)
  })

  it('keeps the formulas of a markdown answer, with their signs untouched', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(
      editor,
      '### Division\n\n**1. Write it:**\n\n\\[ \\frac{18,000}{300} \\]\n\nIf $x_1 * y_2$ holds:\n\n- see \\(a_1\\)\n\n\\[ \\boxed{60} \\]',
    )
    expect(editor.querySelector('h3')).toHaveTextContent('Division')
    expect(editor.querySelector('strong')).toHaveTextContent('1. Write it:')
    const blocks = [...editor.querySelectorAll('[data-type="block-math"]')].map((node) =>
      node.getAttribute('data-latex'),
    )
    expect(blocks).toEqual(['\\frac{18,000}{300}', '\\boxed{60}'])
    const inline = [...editor.querySelectorAll('[data-type="inline-math"]')].map((node) =>
      node.getAttribute('data-latex'),
    )
    expect(inline).toEqual(['x_1 * y_2', 'a_1'])
    expect(editor.querySelector('em')).toBeNull()
    expect(editor).not.toHaveTextContent('JNMATH')
  })

  it('does not change a text that is not markdown', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.paste('line one\nline two is a - b = c, 2.5 and snake_case_name')
    expect(editor.querySelectorAll('p')).toHaveLength(2)
    expect(editor).toHaveTextContent('line two is a - b = c, 2.5 and snake_case_name')
  })

  it('still reads formulas written without markdown', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, 'Solve:\n\\[ x=1 \\]')
    expect(editor.querySelector('[data-type="block-math"]')).toHaveAttribute('data-latex', 'x=1')
  })
})
