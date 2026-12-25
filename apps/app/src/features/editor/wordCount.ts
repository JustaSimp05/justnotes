export type TextCount = { words: number; characters: number }

// The words and characters of a text. The words are found by the rules of the language itself, so
// Chinese or Japanese, which do not put spaces between words, are counted too. Line breaks are not
// characters.
export function countText(text: string): TextCount {
  const words = new Intl.Segmenter(undefined, { granularity: 'word' })
  const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return {
    words: [...words.segment(text)].filter((part) => part.isWordLike).length,
    characters: [...characters.segment(text.replace(/\n/g, ''))].length,
  }
}
