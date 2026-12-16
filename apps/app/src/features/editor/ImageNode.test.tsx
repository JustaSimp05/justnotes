import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { addImage } from '../images/operations'
import { db } from '../notes/db'
import { serializeContent } from './content'
import { RichTextEditor } from './RichTextEditor'

const created: string[] = []

beforeEach(async () => {
  await db.images.clear()
  created.length = 0
  // jsdom cannot make addresses for files.
  URL.createObjectURL = vi.fn(() => {
    const address = `blob:picture-${created.length}`
    created.push(address)
    return address
  })
  URL.revokeObjectURL = vi.fn()
})

function storedWithImage(imageId: string) {
  return serializeContent({
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
      { type: 'image', attrs: { imageId } },
      { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
    ],
  })
}

function renderEditor(content: string, onChange = vi.fn()) {
  return render(
    <RichTextEditor
      content={content}
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
}

async function savedPicture() {
  return addImage({
    noteId: 'n1',
    blob: new Blob(['x'], { type: 'image/png' }),
    width: 40,
    height: 20,
  })
}

describe('picture in the editor', () => {
  it('shows the stored picture with its size and a description', async () => {
    const image = await savedPicture()
    renderEditor(storedWithImage(image.id))
    const picture = await screen.findByRole('img', { name: 'Picture' })
    expect(picture).toHaveAttribute('src', 'blob:picture-0')
    expect(picture).toHaveAttribute('width', '40')
    expect(picture).toHaveAttribute('height', '20')
  })

  it('keeps the text around it', async () => {
    const image = await savedPicture()
    renderEditor(storedWithImage(image.id))
    await screen.findByRole('img', { name: 'Picture' })
    expect(screen.getByText('Before')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })

  it('shows a message where the picture cannot be found', async () => {
    renderEditor(storedWithImage('missing-id'))
    expect(await screen.findByRole('img', { name: 'Picture not available' })).toHaveTextContent(
      'Picture not available',
    )
  })
})
