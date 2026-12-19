import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { parseContent } from './content'
import { RichTextEditor } from './RichTextEditor'
import {
  DEFAULT_BORDERS,
  readBorders,
  sanitizeBorderColor,
  sanitizeBorderStyle,
  sanitizeBorderWidth,
} from './tableBorders'

type Node = { type: string; attrs?: Record<string, unknown>; content?: Node[] }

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
  const lastTable = (): Node | undefined =>
    (parseContent(String(onChange.mock.lastCall?.[0] ?? '')).content as Node[] | undefined)?.find(
      (node) => node.type === 'table',
    )
  return { onChange, lastTable }
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Table' }))
}

async function makeTable(user: ReturnType<typeof userEvent.setup>) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Insert table…' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Insert' }))
}

describe('what is accepted for the lines of a table', () => {
  it('keeps the known values and turns everything else into the default', () => {
    expect(sanitizeBorderStyle('none')).toBe('none')
    expect(sanitizeBorderStyle('dotted')).toBe('all')
    expect(sanitizeBorderStyle(null)).toBe('all')
    expect(sanitizeBorderWidth('3')).toBe(3)
    expect(sanitizeBorderWidth(3)).toBe(3)
    expect(sanitizeBorderWidth(99)).toBe(1)
    expect(sanitizeBorderWidth('x')).toBe(1)
    expect(sanitizeBorderColor('#c580bb')).toBe('#c580bb')
    expect(sanitizeBorderColor('red')).toBeNull()
    expect(sanitizeBorderColor('#fff; background:url(x)')).toBeNull()
    expect(sanitizeBorderColor(null)).toBeNull()
  })

  it('reads the lines of a table, or the default ones when it has none', () => {
    expect(readBorders({})).toEqual(DEFAULT_BORDERS)
    expect(readBorders({ borderStyle: 'outer', borderWidth: 2, borderColor: '#112233' })).toEqual({
      style: 'outer',
      width: 2,
      color: '#112233',
    })
  })
})

describe('borders of a table', () => {
  it('has the entry off while the cursor is not in a table', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    expect(screen.getByRole('menuitem', { name: 'Borders…' })).toBeDisabled()
  })

  it('draws all the lines, thin and in the color of the theme, to begin with', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    const table = await screen.findByRole('table')
    expect(table).toHaveAttribute('data-borders', 'all')
    expect(table).toHaveAttribute('data-border-width', '1')
    expect(table.getAttribute('style')).toContain('--table-border-width: 1px')
    expect(table.getAttribute('style')).not.toContain('--table-border-color')
  })

  it('opens the window with the current lines, and cancel changes nothing', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Borders…' }))
    const dialog = screen.getByRole('dialog', { name: 'Table borders' })
    expect(within(dialog).getByRole('radio', { name: 'All lines' })).toBeChecked()
    expect(within(dialog).getByRole('radio', { name: '1' })).toBeChecked()
    expect(within(dialog).getByRole('radio', { name: 'Theme color' })).toBeChecked()

    await user.click(within(dialog).getByRole('radio', { name: 'No lines' }))
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(lastTable()?.attrs?.borderStyle).toBe('all')
  })

  it('changes which lines are drawn and how thick they are', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Borders…' }))
    const dialog = screen.getByRole('dialog', { name: 'Table borders' })
    await user.click(within(dialog).getByRole('radio', { name: 'Outline only' }))
    await user.click(within(dialog).getByRole('radio', { name: '3' }))
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))

    await waitFor(() => expect(lastTable()?.attrs?.borderStyle).toBe('outer'))
    expect(lastTable()?.attrs?.borderWidth).toBe(3)
    const table = screen.getByRole('table')
    expect(table).toHaveAttribute('data-borders', 'outer')
    expect(table.getAttribute('style')).toContain('--table-border-width: 3px')
  })

  it('sets the color of the lines, and goes back to the one of the theme', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Borders…' }))
    let dialog = screen.getByRole('dialog', { name: 'Table borders' })
    const hex = within(dialog).getByLabelText('Hex color')
    await user.clear(hex)
    await user.type(hex, '#336699{Enter}')
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(lastTable()?.attrs?.borderColor).toBe('#336699'))
    expect(screen.getByRole('table').getAttribute('style')).toContain(
      '--table-border-color: #336699',
    )

    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Borders…' }))
    dialog = screen.getByRole('dialog', { name: 'Table borders' })
    expect(within(dialog).getByRole('radio', { name: 'Theme color' })).not.toBeChecked()
    await user.click(within(dialog).getByRole('radio', { name: 'Theme color' }))
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(lastTable()?.attrs?.borderColor).toBeNull())
    expect(screen.getByRole('table').getAttribute('style') ?? '').not.toContain(
      '--table-border-color',
    )
  })

  it('keeps the lines of each table apart', async () => {
    const table = (borderStyle: string) => ({
      type: 'table',
      attrs: { borderStyle, borderWidth: 2, borderColor: null },
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: borderStyle }] }],
            },
          ],
        },
      ],
    })
    renderEditor(
      JSON.stringify({
        type: 'doc',
        content: [table('none'), { type: 'paragraph' }, table('horizontal')],
      }),
    )
    const tables = await screen.findAllByRole('table')
    expect(tables[0]).toHaveAttribute('data-borders', 'none')
    expect(tables[1]).toHaveAttribute('data-borders', 'horizontal')
  })

  it('reads a note whose table has values that are not valid as the default lines', async () => {
    const content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'table',
          attrs: { borderStyle: 'x', borderWidth: 40, borderColor: 'red; color: blue' },
          content: [
            {
              type: 'tableRow',
              content: [{ type: 'tableCell', content: [{ type: 'paragraph' }] }],
            },
          ],
        },
      ],
    })
    renderEditor(content)
    const table = await screen.findByRole('table')
    expect(table).toHaveAttribute('data-borders', 'all')
    expect(table).toHaveAttribute('data-border-width', '1')
    expect(table.getAttribute('style') ?? '').not.toContain('red')
  })
})
