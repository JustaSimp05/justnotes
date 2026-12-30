import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toolbarLabels } from '../../test/toolbarLabels'
import { createHandwritingReader } from './handwriting'
import { ScanTextDialog } from './ScanTextDialog'
import { textToParagraphs } from './textToParagraphs'

const labels = toolbarLabels.scan
const photo = new File(['x'], 'page.jpg', { type: 'image/jpeg' })

function setup(recognize: () => Promise<string>) {
  const onInsert = vi.fn()
  render(
    <ScanTextDialog labels={labels} onInsert={onInsert} onClose={() => {}} recognize={recognize} />,
  )
  const choose = () =>
    userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, photo)
  return { onInsert, choose }
}

describe('reading the text of a photo', () => {
  it('shows what was read, lets it be corrected and inserts it', async () => {
    const { onInsert, choose } = setup(async () => 'Helo')
    await choose()
    const box = await screen.findByLabelText(labels.result)
    await userEvent.clear(box)
    await userEvent.type(box, 'Hello')
    await userEvent.click(screen.getByRole('button', { name: labels.insert }))
    expect(onInsert).toHaveBeenCalledWith('Hello')
  })

  it('says when there is no text, or it could not be read', async () => {
    const found = setup(async () => '')
    await found.choose()
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.nothing)
  })

  it('says when reading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { choose } = setup(async () => Promise.reject(new Error('broken')))
    await choose()
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.failed)
    vi.restoreAllMocks()
  })

  it('reads with the reader of handwriting only when the box is marked', async () => {
    const recognize = vi.fn(async () => 'printed')
    const handwriting = vi.fn<() => Promise<string | null>>()
    handwriting.mockResolvedValueOnce(null).mockResolvedValue('by hand')
    render(
      <ScanTextDialog
        labels={labels}
        onInsert={() => {}}
        onClose={() => {}}
        recognize={recognize}
        handwriting={handwriting}
      />,
    )
    const choose = () =>
      userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, photo)

    await userEvent.click(screen.getByRole('checkbox', { name: labels.handwriting }))
    await choose()
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.downloading)
    await choose()
    expect(await screen.findByLabelText(labels.result)).toHaveValue('by hand')
    expect(recognize).not.toHaveBeenCalled()
  })

  it('asks the plugin of the phone, and knows when its reader is still coming', async () => {
    const read = vi.fn().mockResolvedValueOnce({ downloading: true })
    read.mockResolvedValue({ text: ' hola \n' })
    const reader = createHandwritingReader({ read }, async () => 'data')
    expect(await reader(photo)).toBeNull()
    expect(await reader(photo)).toBe('hola')
    expect(read).toHaveBeenCalledWith({ data: 'data' })
  })

  it('makes one paragraph for each line, as plain text', () => {
    expect(textToParagraphs('<b>a</b>\n\nb')).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: '<b>a</b>' }] },
      { type: 'paragraph', content: [] },
      { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
    ])
  })
})
