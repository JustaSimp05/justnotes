import { describe, expect, it } from 'vitest'
import {
  contentToPlainText,
  emptyDocument,
  parseContent,
  plainTextToDocument,
  serializeContent,
} from './content'

describe('plainTextToDocument', () => {
  it('turns an empty string into one empty paragraph', () => {
    expect(plainTextToDocument('')).toEqual(emptyDocument())
  })

  it('turns each line into a paragraph', () => {
    expect(plainTextToDocument('one\ntwo')).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'one' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'two' }] },
      ],
    })
  })

  it('keeps blank lines as empty paragraphs and accepts Windows line breaks', () => {
    expect(plainTextToDocument('a\r\n\r\nb').content).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
      { type: 'paragraph' },
      { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
    ])
  })
})

describe('parseContent', () => {
  it('reads old plain text notes as paragraphs', () => {
    expect(parseContent('hello')).toEqual(plainTextToDocument('hello'))
  })

  it('reads an empty note as an empty document', () => {
    expect(parseContent('')).toEqual(emptyDocument())
  })

  it('reads a stored document back', () => {
    const document = {
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Hi' }] }],
    }
    expect(parseContent(JSON.stringify(document))).toEqual(document)
  })

  it('treats text that looks like JSON but is not a document as plain text', () => {
    expect(parseContent('{"a": 1}')).toEqual(plainTextToDocument('{"a": 1}'))
    expect(parseContent('{ not json')).toEqual(plainTextToDocument('{ not json'))
  })
})

describe('serializeContent', () => {
  it('round-trips with parseContent', () => {
    const document = plainTextToDocument('first\nsecond')
    expect(parseContent(serializeContent(document))).toEqual(document)
  })
})

describe('contentToPlainText', () => {
  it('returns old plain text unchanged', () => {
    expect(contentToPlainText('one\ntwo')).toBe('one\ntwo')
  })

  it('returns the text of a stored document without formatting', () => {
    const stored = serializeContent({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title' }] },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Some ' },
            { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    })
    expect(contentToPlainText(stored)).toBe('Title\nSome bold')
  })

  it('keeps formulas as LaTeX between dollar signs', () => {
    const stored = serializeContent({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Area ' },
            { type: 'inlineMath', attrs: { latex: 'x^2' } },
          ],
        },
        { type: 'blockMath', attrs: { latex: 'a+b' } },
      ],
    })
    expect(contentToPlainText(stored)).toBe('Area $x^2$\n$$a+b$$')
  })

  it('keeps the caption of a picture and nothing for a picture without one', () => {
    const stored = serializeContent({
      type: 'doc',
      content: [
        { type: 'image', attrs: { imageId: 'a', caption: 'The beach' } },
        { type: 'image', attrs: { imageId: 'b', caption: '' } },
        { type: 'image', attrs: { imageId: 'c' } },
      ],
    })
    expect(contentToPlainText(stored)).toBe('The beach\n\n')
  })

  it('returns an empty string for an empty note', () => {
    expect(contentToPlainText('')).toBe('')
  })
})
