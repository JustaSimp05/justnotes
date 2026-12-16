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

function pasteText(editorElement: HTMLElement, text: string) {
  fireEvent.paste(editorElement, {
    clipboardData: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
      types: ['text/plain'],
      files: [],
      items: [],
    },
  })
}

async function typeText(text: string) {
  const user = userEvent.setup()
  const editor = renderEditor()
  await user.click(editor)
  await user.keyboard(text)
  return editor
}

describe('typing asterisks and underscores that are not emphasis', () => {
  it.each([
    ['a product', '5 * 3 * 2'],
    ['a longer product', '2 * 3 * 4 * 5'],
    ['a power', '2 ** 3 ** 2'],
    ['a snake_case name', 'my_var_name and other_var_name'],
    ['spaced underscores', 'a _ b _ c'],
  ])('keeps %s as plain text', async (_name, text) => {
    const editor = await typeText(text)
    expect(editor).toHaveTextContent(text)
    expect(editor.querySelector('em')).toBeNull()
    expect(editor.querySelector('strong')).toBeNull()
  })

  it('still makes italic from *text* and _text_', async () => {
    const editor = await typeText('some *slanted* and _also slanted_ words')
    expect([...editor.querySelectorAll('em')].map((em) => em.textContent)).toEqual([
      'slanted',
      'also slanted',
    ])
    expect(editor).toHaveTextContent('some slanted and also slanted words')
  })

  it('still makes bold from **text** and __text__', async () => {
    const editor = await typeText('some **strong** and __also strong__ words')
    expect([...editor.querySelectorAll('strong')].map((node) => node.textContent)).toEqual([
      'strong',
      'also strong',
    ])
  })

  it('keeps a product that follows an italic word', async () => {
    const editor = await typeText('*note* then 5 * 3 * 2')
    expect([...editor.querySelectorAll('em')].map((em) => em.textContent)).toEqual(['note'])
    expect(editor).toHaveTextContent('note then 5 * 3 * 2')
  })
})

describe('pasting asterisks that are not emphasis', () => {
  it('keeps each line of a pasted text with several lines', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, 'first\n5 * 3 * 2\n\nlast')
    expect([...editor.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'first',
      '5 * 3 * 2',
      '',
      'last',
    ])
    expect(editor.querySelector('em')).toBeNull()
  })

  it('puts the text where the cursor is, after what was already written', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    await user.keyboard('Result: ')
    pasteText(editor, '5 * 3 * 2')
    expect(editor).toHaveTextContent('Result: 5 * 3 * 2')
  })

  it('still turns real markdown into formatted text', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, 'This is **bold** and *slanted*.')
    expect(editor.querySelector('strong')).toHaveTextContent('bold')
    expect(editor.querySelector('em')).toHaveTextContent('slanted')
  })

  it.each(['5 * 3 * 2', '2 ** 3 ** 2', 'a _ b _ c'])('keeps "%s" as plain text', async (text) => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    pasteText(editor, text)
    expect(editor).toHaveTextContent(text)
    expect(editor.querySelector('em')).toBeNull()
    expect(editor.querySelector('strong')).toBeNull()
  })
})
