import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { contentToPlainText, parseContent } from './content'
import { RichTextEditor } from './RichTextEditor'

type Node = { type: string; content?: Node[] }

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
  const lastContent = () => String(onChange.mock.lastCall?.[0] ?? '')
  const lastTable = (): Node | undefined =>
    (parseContent(lastContent()).content as Node[] | undefined)?.find(
      (node) => node.type === 'table',
    )
  return { onChange, lastContent, lastTable }
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Table' }))
  return screen.getByRole('menu', { name: 'Table options' })
}

async function insert(user: ReturnType<typeof userEvent.setup>, rows?: string, columns?: string) {
  await openMenu(user)
  await user.click(screen.getByRole('menuitem', { name: 'Insert table…' }))
  const dialog = screen.getByRole('dialog')
  if (rows !== undefined) {
    await user.clear(within(dialog).getByLabelText('Rows'))
    await user.type(within(dialog).getByLabelText('Rows'), rows)
  }
  if (columns !== undefined) {
    await user.clear(within(dialog).getByLabelText('Columns'))
    await user.type(within(dialog).getByLabelText('Columns'), columns)
  }
  await user.click(within(dialog).getByRole('button', { name: 'Insert' }))
}

const rowsOf = (table: Node | undefined) => table?.content?.length ?? 0
const columnsOf = (table: Node | undefined) => table?.content?.[0]?.content?.length ?? 0

describe('table button', () => {
  it('is one button that opens a menu to insert a table', async () => {
    const user = userEvent.setup()
    renderEditor()
    expect(screen.getAllByRole('button', { name: 'Table' })).toHaveLength(1)
    await openMenu(user)
    expect(screen.getByRole('menuitem', { name: 'Insert table…' })).toBeEnabled()
  })

  it('keeps the actions on a table off while the cursor is not in one', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    for (const name of ['Add row below', 'Add column on the right', 'Delete table']) {
      expect(screen.getByRole('menuitem', { name })).toBeDisabled()
    }
  })

  it('inserts a table of 3 rows and 3 columns with a header row by default', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    expect(rowsOf(lastTable())).toBe(3)
    expect(columnsOf(lastTable())).toBe(3)
    expect(lastTable()?.content?.[0]?.content?.[0]?.type).toBe('tableHeader')
    expect(lastTable()?.content?.[1]?.content?.[0]?.type).toBe('tableCell')
  })

  it('inserts the size that was asked for', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user, '2', '5')
    await waitFor(() => expect(lastTable()).toBeDefined())
    expect(rowsOf(lastTable())).toBe(2)
    expect(columnsOf(lastTable())).toBe(5)
  })

  it('never makes a table bigger than the limit', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user, '500', '99')
    await waitFor(() => expect(lastTable()).toBeDefined())
    expect(rowsOf(lastTable())).toBe(30)
    expect(columnsOf(lastTable())).toBe(10)
  })

  it('does nothing when the dialog is cancelled', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Insert table…' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('adds and deletes rows and columns, and the header row, from the menu', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user, '2', '2')
    await waitFor(() => expect(lastTable()).toBeDefined())

    const run = async (name: string) => {
      await openMenu(user)
      await user.click(screen.getByRole('menuitem', { name }))
    }
    await run('Add row below')
    await waitFor(() => expect(rowsOf(lastTable())).toBe(3))
    await run('Add column on the right')
    await waitFor(() => expect(columnsOf(lastTable())).toBe(3))
    await run('Delete row')
    await waitFor(() => expect(rowsOf(lastTable())).toBe(2))
    await run('Delete column')
    await waitFor(() => expect(columnsOf(lastTable())).toBe(2))
  })

  it('turns the header row off and on again', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user, '2', '2')
    await waitFor(() => expect(lastTable()).toBeDefined())
    const firstCell = () => lastTable()?.content?.[0]?.content?.[0]?.type

    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Header row' }))
    await waitFor(() => expect(firstCell()).toBe('tableCell'))
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Header row' }))
    await waitFor(() => expect(firstCell()).toBe('tableHeader'))
  })

  it('deletes the whole table from the menu', async () => {
    const user = userEvent.setup()
    const { lastTable } = renderEditor()
    await insert(user)
    await waitFor(() => expect(lastTable()).toBeDefined())
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Delete table' }))
    await waitFor(() => expect(lastTable()).toBeUndefined())
  })

  it('shows a table that is in the note, and keeps it as it is when nothing changes', async () => {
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
                  type: 'tableHeader',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Name' }] }],
                },
                {
                  type: 'tableHeader',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Age' }] }],
                },
              ],
            },
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Ana' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: '20' }] }],
                },
              ],
            },
          ],
        },
      ],
    })
    renderEditor(content)
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Ana')).toBeInTheDocument()
    expect(within(table).getAllByRole('columnheader')).toHaveLength(2)
  })
})

describe('text of a table', () => {
  it('keeps the cells and the rows apart in the plain text', () => {
    const cell = (type: string, text: string) => ({
      type,
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    })
    const content = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [cell('tableHeader', 'Name'), cell('tableHeader', 'Age')],
            },
            { type: 'tableRow', content: [cell('tableCell', 'Ana'), cell('tableCell', '20')] },
          ],
        },
      ],
    })
    expect(contentToPlainText(content)).toBe('Name Age\nAna 20')
  })
})
