import { describe, expect, it } from 'vitest'
import { closesFalseEmphasis, hasFalseEmphasis } from './plainEmphasis'

describe('closesFalseEmphasis', () => {
  it.each([
    ['5 * 3 ', '*'],
    ['2 * 3 * 4 ', '*'],
    ['2 ** 3 *', '*'],
    ['a _ b ', '_'],
    ['*note* then 5 * 3 ', '*'],
    ['x * y', '*'],
  ])('is true when "%s" + "%s" would italicize text with spaces at its ends', (before, text) => {
    expect(closesFalseEmphasis(before, text)).toBe(true)
  })

  it.each([
    ['some *slanted', '*'],
    ['some **strong*', '*'],
    ['some **strong**', '*'],
    ['some _slanted', '_'],
    ['one *a b c', '*'],
    ['a * b', ' '],
    ['5 * 3 * 2', '2'],
    ['', '*'],
    ['3 *', '*'],
  ])('is false for "%s" + "%s", which is real emphasis or not a closing mark', (before, text) => {
    expect(closesFalseEmphasis(before, text)).toBe(false)
  })
})

describe('hasFalseEmphasis', () => {
  it('is true for a product, a power and spaced underscores', () => {
    expect(hasFalseEmphasis('5 * 3 * 2')).toBe(true)
    expect(hasFalseEmphasis('2 ** 3 ** 2')).toBe(true)
    expect(hasFalseEmphasis('a _ b _ c')).toBe(true)
  })

  it('finds it in any line', () => {
    expect(hasFalseEmphasis('first line\nthen 5 * 3 * 2\nlast')).toBe(true)
    expect(hasFalseEmphasis('first line\r\nthen 5 * 3 * 2')).toBe(true)
  })

  it('is false for text with no marks or with real emphasis', () => {
    expect(hasFalseEmphasis('nothing special here')).toBe(false)
    expect(hasFalseEmphasis('some *slanted* and **strong** text')).toBe(false)
    expect(hasFalseEmphasis('my_var_name')).toBe(false)
  })
})
