import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import userEvent from '@testing-library/user-event'
import { EditorContent, useEditor } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toolbarLabels } from '../../test/toolbarLabels'
import { addImage } from '../images/operations'
import { db } from '../notes/db'
import { NoteImageNode } from './imageExtension'

// jsdom has no pointer events.
class FakePointerEvent extends MouseEvent {}
Object.assign(window, { PointerEvent: FakePointerEvent })

let editor: Editor | null = null

function Harness({ content }: { content: object }) {
  const instance = useEditor({
    extensions: [StarterKit, NoteImageNode.configure({ labels: toolbarLabels.image })],
    content,
  })
  useEffect(() => {
    editor = instance
  }, [instance])
  return <EditorContent editor={instance} />
}

async function setup(width: number | null = null) {
  const image = await addImage({
    noteId: 'n',
    blob: new Blob(['x'], { type: 'image/png' }),
    width: 200,
    height: 100,
  })
  render(
    <Harness
      content={{
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] },
          { type: 'image', attrs: { imageId: image.id, width } },
          { type: 'paragraph' },
        ],
      }}
    />,
  )
  await screen.findByRole('img', { name: 'Picture' })
  return image
}

function imageNode() {
  return editor?.getJSON().content?.find((block) => block.type === 'image')
}

function select() {
  const position = editor!.state.doc.content.child(0).nodeSize
  act(() => {
    editor!.commands.setNodeSelection(position)
  })
}

beforeEach(async () => {
  await db.images.clear()
  URL.createObjectURL = vi.fn(() => 'blob:picture')
  URL.revokeObjectURL = vi.fn()
  vi.restoreAllMocks()
})

describe('picture size', () => {
  it('has no width until the user chooses one, and shows the size of the file', async () => {
    await setup()
    expect(imageNode()?.attrs?.width).toBeNull()
    expect(screen.getByRole('img', { name: 'Picture' })).toHaveAttribute('width', '200')
  })

  it('shows the saved width as a percentage of the note', async () => {
    await setup(40)
    const box = document.querySelector<HTMLElement>('[data-image-box]')!
    expect(box.style.width).toBe('40%')
  })

  it('shows no size controls until the picture is selected', async () => {
    await setup()
    expect(screen.queryByRole('group', { name: 'Image size' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Resize image' })).not.toBeInTheDocument()
    select()
    expect(await screen.findByRole('group', { name: 'Image size' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resize image' })).toBeInTheDocument()
  })

  it('has buttons for 25, 50, 75 and 100 percent', async () => {
    await setup()
    select()
    const group = await screen.findByRole('group', { name: 'Image size' })
    expect(Array.from(group.querySelectorAll('button')).map((b) => b.textContent)).toEqual([
      '25%',
      '50%',
      '75%',
      '100%',
    ])
  })

  it('sets the width with a button and marks it as the current one', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: '50%' }))
    expect(imageNode()?.attrs?.width).toBe(50)
    expect(screen.getByRole('button', { name: '50%' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '25%' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('goes back one step with undo', async () => {
    const user = userEvent.setup()
    await setup()
    select()
    await user.click(await screen.findByRole('button', { name: '75%' }))
    act(() => {
      editor!.commands.undo()
    })
    expect(imageNode()?.attrs?.width).toBeNull()
  })
})

describe('dragging the handle', () => {
  function mockSizes() {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const width = this.hasAttribute('data-image-box') ? 400 : 800
      return {
        width,
        height: 100,
        top: 0,
        left: 0,
        right: width,
        bottom: 100,
        x: 0,
        y: 0,
      } as DOMRect
    })
  }

  it('changes the width while it is dragged and saves it once, when it is let go', async () => {
    mockSizes()
    await setup()
    select()
    const handle = await screen.findByRole('button', { name: 'Resize image' })
    fireEvent.pointerDown(handle, { clientX: 400 })
    fireEvent.pointerMove(handle, { clientX: 500 })
    const box = document.querySelector<HTMLElement>('[data-image-box]')!
    expect(box.style.width).toBe('63%')
    // Not saved yet: only shown.
    expect(imageNode()?.attrs?.width).toBeNull()
    fireEvent.pointerUp(handle, { clientX: 500 })
    expect(imageNode()?.attrs?.width).toBe(63)
  })

  it('does nothing when the handle is only pressed and let go', async () => {
    mockSizes()
    await setup(40)
    select()
    const handle = await screen.findByRole('button', { name: 'Resize image' })
    fireEvent.pointerDown(handle, { clientX: 400 })
    fireEvent.pointerUp(handle, { clientX: 400 })
    expect(imageNode()?.attrs?.width).toBe(40)
  })

  it('never goes under the minimum or over the whole note', async () => {
    mockSizes()
    await setup()
    select()
    const handle = await screen.findByRole('button', { name: 'Resize image' })
    fireEvent.pointerDown(handle, { clientX: 400 })
    fireEvent.pointerMove(handle, { clientX: 9000 })
    fireEvent.pointerUp(handle, { clientX: 9000 })
    expect(imageNode()?.attrs?.width).toBe(100)
    fireEvent.pointerDown(handle, { clientX: 400 })
    fireEvent.pointerMove(handle, { clientX: -9000 })
    fireEvent.pointerUp(handle, { clientX: -9000 })
    expect(imageNode()?.attrs?.width).toBe(10)
  })

  it('can be resized with the arrow keys when the handle has the focus', async () => {
    const user = userEvent.setup()
    await setup(50)
    select()
    const handle = await screen.findByRole('button', { name: 'Resize image' })
    handle.focus()
    await user.keyboard('{ArrowRight}')
    expect(imageNode()?.attrs?.width).toBe(60)
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(imageNode()?.attrs?.width).toBe(40)
  })
})

describe('keys with the picture selected', () => {
  // jsdom does not give the focus to the editor by itself, so the key goes straight to it.
  function press(key: string) {
    fireEvent.keyDown(editor!.view.dom, { key })
  }

  it('makes it smaller with - and bigger with +', async () => {
    // The sizes of the page are all 0 in jsdom, so the picture counts as using the whole note.
    await setup(50)
    select()
    press('-')
    expect(imageNode()?.attrs?.width).toBe(90)
    press('-')
    expect(imageNode()?.attrs?.width).toBe(90)
    press('+')
    expect(imageNode()?.attrs?.width).toBe(100)
    press('=')
    expect(imageNode()?.attrs?.width).toBe(100)
  })

  it('does not take the keys when text is being written', async () => {
    await setup(50)
    act(() => {
      editor!.commands.setTextSelection(2)
    })
    press('-')
    expect(imageNode()?.attrs?.width).toBe(50)
  })
})

describe('width in the stored note', () => {
  it('is kept in the document and read back from HTML', async () => {
    await setup(30)
    expect(imageNode()?.attrs?.width).toBe(30)
    expect(editor!.getHTML()).toContain('data-width="30"')
    act(() => {
      editor!.commands.setContent('<img data-image-id="x" data-width="250">')
    })
    expect(imageNode()?.attrs?.width).toBe(100)
    act(() => {
      editor!.commands.setContent('<img data-image-id="x" data-width="abc">')
    })
    expect(imageNode()?.attrs?.width).toBeNull()
  })
})
