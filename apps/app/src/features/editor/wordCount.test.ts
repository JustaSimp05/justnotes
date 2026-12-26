import { describe, expect, it } from 'vitest'
import { countText } from './wordCount'

describe('countText', () => {
  it('counts words and characters, not punctuation as words or line breaks', () => {
    expect(countText('Hola, mundo.\nAdiós')).toEqual({ words: 3, characters: 17 })
    expect(countText('')).toEqual({ words: 0, characters: 0 })
  })

  it('counts an emoji as one character and words without spaces between them', () => {
    expect(countText('👍🏽').characters).toBe(1)
    expect(countText('我喜欢笔记').words).toBeGreaterThan(1)
  })
})
