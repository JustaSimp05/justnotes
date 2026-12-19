import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { parseContent } from './content'
import { RichTextEditor } from './RichTextEditor'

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
  // The widths of the first row, one per column.
  const widths = () => lastTable()?.content?.[0]?.content?.map((cell) => cell.attrs?.colwidth)
  return { lastTable, widths }
}

async function openMenu(user: User) {
  await user.click(screen.getByRole('button', { name: 'Table' }))
}

async function makeTable(user: User) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Insert table…' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Insert' }))
}

async function chooseWidth(user: User, name: string) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Column width' }))
  await user.click(screen.getByRole('menuitem', { name }))
}

describe('width of a column', () => {
  it('has the entry off while the cursor is not in a table', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    expect(screen.getByRole('menuitem', { name: 'Column width' })).toBeDisabled()
  })

  it('gives a width to the column of the cursor, and to no other', async () => {
    const user = userEvent.setup()
    const { lastTable, widths } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseWidth(user, 'Wide')

    await waitFor(() => expect(widths()?.[0]).toEqual([260]))
    expect(widths()?.[1]).toBeNull()
    // Every row of that column has it.
    const column = lastTable()?.content?.map((row) => row.content?.[0]?.attrs?.colwidth)
    expect(column).toEqual([[260], [260], [260]])
  })

  it('offers three widths, and goes back to the automatic one', async () => {
    const user = userEvent.setup()
    const { lastTable, widths } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())

    await chooseWidth(user, 'Narrow')
    await waitFor(() => expect(widths()?.[0]).toEqual([80]))
    await chooseWidth(user, 'Normal')
    await waitFor(() => expect(widths()?.[0]).toEqual([150]))
    await chooseWidth(user, 'Automatic')
    await waitFor(() => expect(widths()?.[0]).toBeNull())
  })

  it('gives the width to every selected column', async () => {
    const user = userEvent.setup()
    const { lastTable, widths } = renderEditor()
    await makeTable(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Cells' }))
    await user.click(screen.getByRole('menuitem', { name: 'Select row' }))

    await chooseWidth(user, 'Narrow')

    await waitFor(() => expect(widths()).toEqual([[80], [80], [80]]))
  })

  it('keeps the widths when the note is opened again', async () => {
    const cell = (colwidth: number[] | null) => ({
      type: 'tableCell',
      attrs: { colwidth },
      content: [{ type: 'paragraph' }],
    })
    renderEditor(
      JSON.stringify({
        type: 'doc',
        content: [
          { type: 'table', content: [{ type: 'tableRow', content: [cell([200]), cell(null)] }] },
        ],
      }),
    )
    const table = await screen.findByRole('table')
    expect(table.querySelectorAll('col')[0]?.style.width).toBe('200px')
  })
})
