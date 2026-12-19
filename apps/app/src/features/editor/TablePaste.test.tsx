import 'fake-indexeddb/auto'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { RichTextEditor } from './RichTextEditor'
import { looksLikeMarkdown } from './markdownPaste'

function renderEditor() {
  const onChange = vi.fn()
  render(
    <RichTextEditor
      content=""
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  return screen.getByLabelText('Content')
}

function paste(editorElement: HTMLElement, data: { text?: string; html?: string }) {
  fireEvent.paste(editorElement, {
    clipboardData: {
      getData: (type: string) =>
        type === 'text/html' ? (data.html ?? '') : type === 'text/plain' ? (data.text ?? '') : '',
      types: [data.html ? 'text/html' : '', data.text ? 'text/plain' : ''].filter(Boolean),
      files: [],
      items: [],
    },
  })
}

const rowsText = (table: Element) =>
  [...table.querySelectorAll('tr')].map((row) =>
    [...row.querySelectorAll('th, td')].map((cell) => cell.textContent),
  )

const CHAT_TABLE = `| Name | Age | City |
|:-----|:---:|-----:|
| Ana | 20 | Lima |
| Luis | 31 | Quito |`

describe('does a text look like a markdown table', () => {
  it('knows a table by its row of dashes', () => {
    expect(looksLikeMarkdown(CHAT_TABLE)).toBe(true)
    expect(looksLikeMarkdown('a | b\n--- | ---\n1 | 2')).toBe(true)
    expect(looksLikeMarkdown('Here it is:\n\n| a | b |\n| - | - |\n| 1 | 2 |\n')).toBe(true)
  })

  it('does not take other texts with bars for a table', () => {
    expect(looksLikeMarkdown('a | b | c')).toBe(false)
    expect(looksLikeMarkdown('x | y\nplain text\n1 | 2')).toBe(false)
    expect(looksLikeMarkdown('cmd1 | cmd2\n--help')).toBe(false)
  })
})

describe('pasting a markdown table', () => {
  it('makes a real table with a header row', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, { text: CHAT_TABLE })

    const table = editor.querySelector('table')
    expect(table).not.toBeNull()
    expect(rowsText(table as Element)).toEqual([
      ['Name', 'Age', 'City'],
      ['Ana', '20', 'Lima'],
      ['Luis', '31', 'Quito'],
    ])
    expect(table?.querySelectorAll('th')).toHaveLength(3)
    expect(editor).not.toHaveTextContent('|')
    expect(editor).not.toHaveTextContent('---')
  })

  it('keeps the alignment of the columns', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, { text: CHAT_TABLE })

    const cells = [...editor.querySelectorAll('tbody tr:first-child td, tr:nth-child(2) td')]
    expect(cells.map((cell) => cell.getAttribute('data-align'))).toEqual([
      'left',
      'center',
      'right',
    ])
  })

  it('keeps the text around the table, and the formatting inside it', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, {
      text: 'Here it is:\n\n| Item | Note |\n| --- | --- |\n| **Bold** | *slanted* and `code` |\n\nThat is all.',
    })

    expect(editor).toHaveTextContent('Here it is:')
    expect(editor).toHaveTextContent('That is all.')
    expect(editor.querySelector('td strong')).toHaveTextContent('Bold')
    expect(editor.querySelector('td em')).toHaveTextContent('slanted')
    expect(editor.querySelector('td code')).toHaveTextContent('code')
  })

  it('makes the formulas of the cells real formulas', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, { text: '| Formula | Value |\n| --- | --- |\n| $x^2$ | 4 |' })
    expect(editor.querySelector('td [data-type="inline-math"]')).toHaveAttribute(
      'data-latex',
      'x^2',
    )
  })

  it('is not made a table when it is pasted without formatting', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    fireEvent.keyDown(editor, { key: 'Shift', shiftKey: true })
    paste(editor, { text: CHAT_TABLE })
    expect(editor.querySelector('table')).toBeNull()
    expect(editor).toHaveTextContent('| Name | Age | City |')
  })

  it('keeps a pipe that is not a table as plain text', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, { text: 'a | b | c' })
    expect(editor.querySelector('table')).toBeNull()
    expect(editor).toHaveTextContent('a | b | c')
  })

  it('reads a big table without stopping the app', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    const rows = Array.from(
      { length: 150 },
      (_, row) =>
        `| ${Array.from({ length: 8 }, (_, column) => `r${row}c${column}`).join(' | ')} |`,
    )
    const started = Date.now()
    paste(editor, { text: `| ${'h | '.repeat(7)}h |\n|${' --- |'.repeat(8)}\n${rows.join('\n')}` })
    expect(editor.querySelectorAll('tr')).toHaveLength(151)
    expect(Date.now() - started).toBeLessThan(5000)
  })
})

describe('pasting a table from a page, Word or a spreadsheet', () => {
  it('makes a real table and ignores its colors, borders and sizes', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, {
      html: `<table style="border: 5px solid red; width: 900px; background: yellow">
        <thead><tr><th style="background: #ff0000; color: white">Name</th><th>Age</th></tr></thead>
        <tbody><tr><td style="background-color: #00ff00; border: 3px dotted blue">Ana</td><td>20</td></tr></tbody>
      </table>`,
    })

    const table = editor.querySelector('table') as HTMLTableElement
    expect(table).not.toBeNull()
    expect(rowsText(table)).toEqual([
      ['Name', 'Age'],
      ['Ana', '20'],
    ])
    // The look is the one of the app: the colors and lines of the page are not brought.
    expect(table).toHaveAttribute('data-borders', 'all')
    expect(table.getAttribute('style') ?? '').not.toContain('red')
    expect(table.getAttribute('style') ?? '').not.toContain('900')
    for (const cell of table.querySelectorAll('th, td')) {
      expect(cell.getAttribute('style') ?? '').not.toContain('background')
      expect(cell.getAttribute('data-background')).toBeNull()
    }
  })

  it('keeps the merged cells and the alignment', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, {
      html: `<table><tr><th colspan="2">Title</th></tr>
        <tr><td style="text-align: right">1</td><td align="center">2</td></tr>
        <tr><td rowspan="1">3</td><td>4</td></tr></table>`,
    })
    expect(editor.querySelector('th')?.getAttribute('colspan')).toBe('2')
    const cells = [...editor.querySelectorAll('td')]
    expect(cells[0]?.getAttribute('data-align')).toBe('right')
    expect(cells[1]?.getAttribute('data-align')).toBe('center')
  })

  it('reads the table that Word copies', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, {
      html: `<html><body><!--StartFragment--><table class="MsoTableGrid" border="1" cellspacing="0" style="border-collapse:collapse">
        <tr><td width="200" valign="top" style="width:150pt;border:solid windowtext 1pt"><p class="MsoNormal"><b><span lang="ES">Materia</span></b></p></td>
        <td width="100" style="background:#D9E2F3"><p class="MsoNormal"><span>Nota</span></p></td></tr>
        <tr><td><p class="MsoNormal"><span>Cálculo</span></p></td><td><p class="MsoNormal"><span>95</span></p></td></tr>
      </table><!--EndFragment--></body></html>`,
    })
    const table = editor.querySelector('table') as HTMLTableElement
    expect(rowsText(table)).toEqual([
      ['Materia', 'Nota'],
      ['Cálculo', '95'],
    ])
    expect(table.querySelector('strong')).toHaveTextContent('Materia')
    expect(table.querySelector('td[data-background]')).toBeNull()
  })

  it('reads the table that a chat shows', async () => {
    const user = userEvent.setup()
    const editor = renderEditor()
    await user.click(editor)
    paste(editor, {
      text: 'a\tb',
      html: `<table data-start="12" data-end="99"><thead><tr><th>Ciudad</th><th style="text-align:right">Habitantes</th></tr></thead>
        <tbody><tr><td>Lima</td><td style="text-align:right">10</td></tr></tbody></table>`,
    })
    expect(rowsText(editor.querySelector('table') as Element)).toEqual([
      ['Ciudad', 'Habitantes'],
      ['Lima', '10'],
    ])
  })
})
