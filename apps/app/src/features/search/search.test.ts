import { describe, expect, it } from 'vitest'
import { serializeContent } from '../editor/content'
import { createNote } from '../notes/note'
import type { Note } from '../notes/types'
import { createSearchIndex, fold, parseQuery } from './search'

function doc(...paragraphs: string[]) {
  return serializeContent({
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: text === '' ? [] : [{ type: 'text', text }],
    })),
  })
}

function note(id: string, title: string, ...paragraphs: string[]): Note {
  return createNote({ title, content: doc(...paragraphs) }, 1000, id)
}

function ids(hits: { note: Note }[]) {
  return hits.map((hit) => hit.note.id)
}

describe('fold', () => {
  it('removes accents and capital letters', () => {
    expect(fold('Canción ÁÉÍÓÚ Üñ')).toBe('cancion aeiou un')
  })

  it('leaves other scripts alone', () => {
    expect(fold('Привет')).toBe('привет')
    expect(fold('日本語')).toBe('日本語')
  })
})

describe('parseQuery', () => {
  it('splits the words, folded, with no repeats', () => {
    expect(parseQuery('  Canción  de  CUNA cancion ')).toEqual(['cancion', 'de', 'cuna'])
  })

  it('is empty for nothing or for spaces', () => {
    expect(parseQuery('')).toEqual([])
    expect(parseQuery('   ')).toEqual([])
  })
})

describe('search', () => {
  it('finds nothing for an empty search', () => {
    expect(createSearchIndex().search([note('a', 'Ideas', 'milk')], '  ')).toEqual([])
  })

  it('finds a word in the title or in the text', () => {
    const notes = [
      note('a', 'Shopping', 'buy milk'),
      note('b', 'Ideas', 'a trip'),
      note('c', 'Milk'),
    ]
    expect(ids(createSearchIndex().search(notes, 'milk')).sort()).toEqual(['a', 'c'])
  })

  it('does not care about capital letters or accents', () => {
    const notes = [note('a', 'Canción de cuna'), note('b', 'Otra')]
    const index = createSearchIndex()
    expect(ids(index.search(notes, 'CANCION'))).toEqual(['a'])
    expect(ids(index.search(notes, 'canción'))).toEqual(['a'])
  })

  it('finds a part of a word', () => {
    expect(ids(createSearchIndex().search([note('a', 'Shopping list')], 'shop'))).toEqual(['a'])
    expect(ids(createSearchIndex().search([note('a', 'Shopping list')], 'ping'))).toEqual(['a'])
  })

  it('needs every word, in any order and in the title or the text', () => {
    const notes = [
      note('a', 'Trip', 'book the hotel'),
      note('b', 'Hotel', 'nothing else'),
      note('c', 'Other', 'hotel and trip'),
    ]
    expect(ids(createSearchIndex().search(notes, 'hotel trip')).sort()).toEqual(['a', 'c'])
    expect(ids(createSearchIndex().search(notes, 'trip hotel')).sort()).toEqual(['a', 'c'])
  })

  it('searches in every paragraph and in old notes of plain text', () => {
    const legacy = createNote({ title: 'Old', content: 'plain text about whales' }, 1000, 'old')
    const notes = [note('a', 'New', 'first', 'second about cats'), legacy]
    const index = createSearchIndex()
    expect(ids(index.search(notes, 'cats'))).toEqual(['a'])
    expect(ids(index.search(notes, 'whales'))).toEqual(['old'])
  })

  it('does not treat what is typed as a pattern', () => {
    const notes = [note('a', 'Price (10$)', 'cost: 5.50 [euro] a+b'), note('b', 'Other')]
    const index = createSearchIndex()
    expect(ids(index.search(notes, '(10$)'))).toEqual(['a'])
    expect(ids(index.search(notes, '5.50'))).toEqual(['a'])
    expect(ids(index.search(notes, '[euro]'))).toEqual(['a'])
    expect(ids(index.search(notes, 'a+b'))).toEqual(['a'])
    expect(ids(index.search(notes, '.*'))).toEqual([])
  })

  it('finds the formula of a note', () => {
    const formula = createNote(
      {
        title: 'Math',
        content: serializeContent({
          type: 'doc',
          content: [{ type: 'blockMath', attrs: { latex: 'x^2 + 1' } }],
        }),
      },
      1000,
      'm',
    )
    expect(ids(createSearchIndex().search([formula], 'x^2'))).toEqual(['m'])
  })

  it('puts the title before the text and the start of a word before the middle', () => {
    const notes = [
      note('text', 'Plans', 'about the garden'),
      note('middle', 'Backgarden', 'x'),
      note('title', 'Garden', 'x'),
    ]
    expect(ids(createSearchIndex().search(notes, 'garden'))).toEqual(['title', 'middle', 'text'])
  })

  it('ranks by the sum of the words', () => {
    const notes = [note('one', 'Garden', 'x'), note('both', 'Garden party', 'x')]
    expect(ids(createSearchIndex().search(notes, 'garden party'))).toEqual(['both'])
    const more = [note('a', 'Garden', 'party'), note('b', 'Garden party', 'y')]
    expect(ids(createSearchIndex().search(more, 'garden party'))).toEqual(['b', 'a'])
  })

  it('keeps the order it was given for notes that match the same', () => {
    const notes = [note('1', 'Cat'), note('2', 'Cat'), note('3', 'Cat')]
    expect(ids(createSearchIndex().search(notes, 'cat'))).toEqual(['1', '2', '3'])
    expect(ids(createSearchIndex().search([...notes].reverse(), 'cat'))).toEqual(['3', '2', '1'])
  })

  it('does not change the notes it is given', () => {
    const notes = [note('a', 'Cat'), note('b', 'Dog')]
    const copy = structuredClone(notes)
    createSearchIndex().search(notes, 'cat')
    expect(notes).toEqual(copy)
  })

  it('sees a note that was edited, and one that was deleted', () => {
    const index = createSearchIndex()
    const first = note('a', 'Ideas', 'milk')
    expect(ids(index.search([first], 'bread'))).toEqual([])
    const edited = { ...first, content: doc('milk and bread'), updatedAt: 2000 }
    expect(ids(index.search([edited], 'bread'))).toEqual(['a'])
    expect(ids(index.search([], 'bread'))).toEqual([])
    expect(ids(index.search([edited], 'bread'))).toEqual(['a'])
  })

  it('sees a change of the text even when the date did not change', () => {
    const index = createSearchIndex()
    const first = note('a', 'Ideas', 'milk')
    expect(ids(index.search([first], 'milk'))).toEqual(['a'])
    const same = { ...first, content: doc('bread') }
    expect(ids(index.search([same], 'milk'))).toEqual([])
    expect(ids(index.search([same], 'bread'))).toEqual(['a'])
  })

  it('finds a note with no text', () => {
    const empty = createNote({ title: '' }, 1000, 'e')
    expect(createSearchIndex().search([empty], 'anything')).toEqual([])
  })
})
