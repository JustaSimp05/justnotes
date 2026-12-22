import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { toolbarLabels } from '../../test/toolbarLabels'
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

  it('makes one paragraph for each line, as plain text', () => {
    expect(textToParagraphs('<b>a</b>\n\nb')).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: '<b>a</b>' }] },
      { type: 'paragraph', content: [] },
      { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
    ])
  })
})
