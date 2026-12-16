import { describe, expect, it } from 'vitest'
import { imageFilesOf, shouldPasteImages } from './imageFiles'

const png = new File(['p'], 'a.png', { type: 'image/png' })
const text = new File(['t'], 'a.txt', { type: 'text/plain' })

type Fake = {
  files?: File[]
  items?: { kind: string; type: string; file: File | null }[]
  text?: string
}

function data({ files = [], items = [], text: plain = '' }: Fake): DataTransfer {
  return {
    files,
    items: items.map((item) => ({
      kind: item.kind,
      type: item.type,
      getAsFile: () => item.file,
    })),
    getData: (type: string) => (type === 'text/plain' ? plain : ''),
  } as unknown as DataTransfer
}

describe('imageFilesOf', () => {
  it('finds nothing without data', () => {
    expect(imageFilesOf(null)).toEqual([])
  })

  it('takes the picture files and leaves the others', () => {
    expect(imageFilesOf(data({ files: [text, png] }))).toEqual([png])
  })

  it('falls back to the items when there are no files', () => {
    const found = imageFilesOf(data({ items: [{ kind: 'file', type: 'image/png', file: png }] }))
    expect(found).toEqual([png])
  })

  it('ignores items that are text or have no file', () => {
    expect(
      imageFilesOf(
        data({
          items: [
            { kind: 'string', type: 'text/plain', file: null },
            { kind: 'file', type: 'image/png', file: null },
          ],
        }),
      ),
    ).toEqual([])
  })
})

describe('shouldPasteImages', () => {
  it('pastes a picture that comes alone', () => {
    expect(shouldPasteImages(data({ files: [png] }))).toBe(true)
  })

  it('does not paste the picture that comes with text, so the text is what is pasted', () => {
    expect(shouldPasteImages(data({ files: [png], text: 'cells' }))).toBe(false)
  })

  it('treats a text of only spaces as no text', () => {
    expect(shouldPasteImages(data({ files: [png], text: '  \n ' }))).toBe(true)
  })

  it('does nothing for plain text or other files', () => {
    expect(shouldPasteImages(data({ text: 'hello' }))).toBe(false)
    expect(shouldPasteImages(data({ files: [text] }))).toBe(false)
    expect(shouldPasteImages(null)).toBe(false)
  })
})
