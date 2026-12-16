import { describe, expect, it } from 'vitest'
import { pluralForm } from './plural'

describe('pluralForm', () => {
  it('uses one and other in languages with two forms', () => {
    const forms = { one: 'note', other: 'notes' }
    expect(pluralForm('en', 1, forms)).toBe('1 note')
    expect(pluralForm('en', 3, forms)).toBe('3 notes')
  })

  it('counts zero as singular in French, as the language does', () => {
    const forms = { one: 'note', other: 'notes' }
    expect(pluralForm('fr', 0, forms)).toBe('0 note')
    expect(pluralForm('fr', 2, forms)).toBe('2 notes')
  })

  it('uses the three forms of Russian', () => {
    const forms = { one: 'заметка', few: 'заметки', many: 'заметок', other: 'заметки' }
    expect(pluralForm('ru', 1, forms)).toBe('1 заметка')
    expect(pluralForm('ru', 21, forms)).toBe('21 заметка')
    expect(pluralForm('ru', 2, forms)).toBe('2 заметки')
    expect(pluralForm('ru', 5, forms)).toBe('5 заметок')
    expect(pluralForm('ru', 11, forms)).toBe('11 заметок')
  })

  it('falls back to other when a form is missing', () => {
    expect(pluralForm('ru', 5, { other: 'x' })).toBe('5 x')
  })
})
