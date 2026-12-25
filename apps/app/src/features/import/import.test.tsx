import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contentToPlainText, parseContent } from '../editor/content'
import { db } from '../notes/db'
import { ImportButton } from './ImportButton'
import { decodeText, fileToNote } from './readFile'

beforeEach(() => db.notes.clear())

const types = (content: string) => parseContent(content).content?.map((node) => node.type)

describe('fileToNote', () => {
  it('reads markdown with its title, lists and formulas', () => {
    const note = fileToNote('a.md', '# My title\n\n- one\n- two\n\nArea $x^2$\n')
    expect(note.title).toBe('My title')
    expect(types(note.content)).toEqual(['bulletList', 'paragraph'])
    expect(contentToPlainText(note.content)).toContain('$x^2$')
  })

  it('keeps a text file as written and names it after the file', () => {
    const note = fileToNote('Shopping.txt', '# not a title\n**as is**')
    expect(note.title).toBe('Shopping')
    expect(contentToPlainText(note.content)).toBe('# not a title\n**as is**')
  })

  it('keeps what was written about a picture it cannot bring', () => {
    const note = fileToNote('p.md', 'Before\n\n![A cat](images/cat.png)')
    expect(contentToPlainText(note.content)).toContain('A cat images/cat.png')
  })

  it('reads the accents of an old Windows file', () => {
    expect(decodeText(new Uint8Array([0x61, 0xf1, 0x6f]).buffer)).toBe('año')
    expect(decodeText(new TextEncoder().encode('año').buffer as ArrayBuffer)).toBe('año')
  })
})

describe('ImportButton', () => {
  it('makes a note of each file and says which one it could not import', async () => {
    const onImported = vi.fn()
    const labels = { importFiles: 'Import', importFailed: (files: string) => `Failed: ${files}` }
    const { container } = render(
      <ImportButton folderId={null} labels={labels} onImported={onImported} />,
    )
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(container.querySelector('input')!, [
      new File(['hello'], 'one.txt'),
      new File(['x'], 'photo.png'),
    ])
    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(screen.getByRole('alert')).toHaveTextContent('Failed: photo.png')
    expect(await db.notes.toArray()).toMatchObject([{ title: 'one' }])
  })
})
