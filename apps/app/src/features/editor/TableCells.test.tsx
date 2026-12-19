import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { parseContent } from './content'
import { RichTextEditor } from './RichTextEditor'
import { sanitizeCellAlign, sanitizeCellColor, sanitizeCellVerticalAlign } from './cellStyle'

type Node = { type: string; attrs?: Record<string, unknown>; content?: Node[] }
type User = ReturnType<typeof userEvent.setup>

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
  const cells = () => lastTable()?.content?.flatMap((row) => row.content ?? []) ?? []
  return { onChange, lastTable, cells }
}

async function openMenu(user: User) {
  await user.click(screen.getByRole('button', { name: 'Table' }))
}

async function makeTable(user: User) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Insert table…' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Insert' }))
}

async function chooseCellAction(user: User, name: string) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Cells' }))
  await user.click(screen.getByRole('menuitem', { name }))
}

describe('what is accepted for a cell', () => {
  it('keeps the known values and leaves out everything else', () => {
    expect(sanitizeCellAlign('center')).toBe('center')
    expect(sanitizeCellAlign('justify')).toBeNull()
    expect(sanitizeCellVerticalAlign('middle')).toBe('middle')
    expect(sanitizeCellVerticalAlign('baseline')).toBeNull()
    expect(sanitizeCellColor('#336699')).toBe('#336699')
    expect(sanitizeCellColor('blue')).toBeNull()
    expect(sanitizeCellColor('#fff; position: fixed')).toBeNull()
  })
})

describe('cells of a table', () => {
  it('has the cell actions off while the cursor is not in a table', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    expect(screen.getByRole('menuitem', { name: 'Cells' })).toBeDisabled()
  })

  it('selects a row from the menu and merges its cells into one', async () => {
    const user = userEvent.setup()
    const { cells, lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseCellAction(user, 'Select row')
    await chooseCellAction(user, 'Merge cells')

    await waitFor(() => expect(lastTable()?.content?.[0]?.content).toHaveLength(1))
    expect(lastTable()?.content?.[0]?.content?.[0]?.attrs?.colspan).toBe(3)
    expect(cells()).toHaveLength(1 + 3 + 3)
  })

  it('selects a column and merges it, and splits the merged cell again', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseCellAction(user, 'Select column')
    await chooseCellAction(user, 'Merge cells')
    await waitFor(() => expect(lastTable()?.content?.[0]?.content?.[0]?.attrs?.rowspan).toBe(3))

    await chooseCellAction(user, 'Split cell')
    await waitFor(() => expect(lastTable()?.content?.[0]?.content?.[0]?.attrs?.rowspan).toBe(1))
    expect(lastTable()?.content?.every((row) => row.content?.length === 3)).toBe(true)
  })

  it('cannot merge one cell, nor split one that is not merged', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Cells' }))
    expect(screen.getByRole('menuitem', { name: 'Merge cells' })).toBeDisabled()
    expect(screen.getByRole('menuitem', { name: 'Split cell' })).toBeDisabled()
  })

  it('sets the color behind the text of the selected cells, and takes it away', async () => {
    const user = userEvent.setup()
    const { cells, lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseCellAction(user, 'Select row')
    await chooseCellAction(user, 'Background color…')
    let dialog = screen.getByRole('dialog', { name: 'Cell background color' })
    const hex = within(dialog).getByLabelText('Hex color')
    await user.clear(hex)
    await user.type(hex, '#336699{Enter}')
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))

    await waitFor(() => expect(cells()[0]?.attrs?.backgroundColor).toBe('#336699'))
    expect(cells()[2]?.attrs?.backgroundColor).toBe('#336699')
    expect(cells()[3]?.attrs?.backgroundColor).toBeNull()
    const styled = screen.getAllByRole('columnheader')[0]
    expect(styled?.style.backgroundColor).toBe('rgb(51, 102, 153)')
    // White text on that blue, so it can be read.
    expect(styled?.style.color).toBe('rgb(255, 255, 255)')

    await chooseCellAction(user, 'Background color…')
    dialog = screen.getByRole('dialog', { name: 'Cell background color' })
    await user.click(within(dialog).getByRole('radio', { name: 'No color' }))
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(cells()[0]?.attrs?.backgroundColor).toBeNull())
    expect(screen.getAllByRole('columnheader')[0]?.getAttribute('style') ?? '').not.toContain(
      'background-color',
    )
  })

  it('aligns the text of the selected cells', async () => {
    const user = userEvent.setup()
    const { cells, lastTable } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseCellAction(user, 'Select column')
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Cells' }))
    await user.click(screen.getByRole('menuitem', { name: 'Alignment' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Center' }))
    await waitFor(() => expect(cells()[0]?.attrs?.align).toBe('center'))
    expect(cells()[3]?.attrs?.align).toBe('center')
    expect(cells()[1]?.attrs?.align).toBeNull()

    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Cells' }))
    await user.click(screen.getByRole('menuitem', { name: 'Alignment' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Bottom' }))
    await waitFor(() => expect(cells()[0]?.attrs?.verticalAlign).toBe('bottom'))
    expect(screen.getAllByRole('columnheader')[0]?.getAttribute('style')).toContain(
      'vertical-align: bottom',
    )
  })

  it('reads a note whose cells have values that are not valid without them', async () => {
    const content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  attrs: {
                    backgroundColor: 'red; position: fixed',
                    align: 'justify',
                    verticalAlign: 'x',
                  },
                  content: [{ type: 'paragraph' }],
                },
              ],
            },
          ],
        },
      ],
    })
    renderEditor(content)
    const cell = (await screen.findAllByRole('cell'))[0]
    expect(cell?.getAttribute('style') ?? '').toBe('')
  })
})
