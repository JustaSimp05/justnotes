import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { ExportPdfButton } from './ExportPdfButton'
import type { printHtml } from './printPage'

const labels = {
  button: 'Export to PDF',
  hint: 'The print window opens',
  working: 'Preparing…',
  failed: 'The PDF could not be prepared.',
}

beforeEach(async () => {
  await db.notes.clear()
  await db.images.clear()
})

describe('ExportPdfButton', () => {
  it('prints the note with its title and text', async () => {
    const note = await addNote({ title: 'Plan', content: 'Do it' })
    const print = vi.fn<typeof printHtml>(async () => {})
    render(<ExportPdfButton noteId={note.id} labels={labels} print={print} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export to PDF' }))
    await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1))
    const [html, options] = print.mock.calls[0] as Parameters<typeof printHtml>
    expect(html).toContain('Plan')
    expect(html).toContain('Do it')
    expect(options.title).toBe('Plan')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Export to PDF' })).toBeEnabled()
  })

  it('tells what the button does when it is pointed at', () => {
    render(<ExportPdfButton noteId="x" labels={labels} print={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Export to PDF' })).toHaveAttribute(
      'title',
      'The print window opens',
    )
  })

  it('shows an error when the page cannot be printed, and lets the user try again', async () => {
    const note = await addNote({ title: 'Plan' })
    const print = vi
      .fn<typeof printHtml>()
      .mockRejectedValueOnce(new Error('no frame'))
      .mockResolvedValueOnce(undefined)
    render(<ExportPdfButton noteId={note.id} labels={labels} print={print} />)
    const button = screen.getByRole('button', { name: 'Export to PDF' })
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('The PDF could not be prepared.')
    await userEvent.click(button)
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(print).toHaveBeenCalledTimes(2)
  })

  it('shows an error for a note that is gone', async () => {
    const print = vi.fn<typeof printHtml>(async () => {})
    render(<ExportPdfButton noteId="missing" labels={labels} print={print} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export to PDF' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(print).not.toHaveBeenCalled()
  })
})
