import { contentToPlainText } from '../editor/content'
import type { Note } from '../notes/types'

// Searching the notes. It works on this device with no internet, on the title and on the text of
// each note. Capital letters and accents do not matter ("Canción" is found by "cancion"), and
// when there are several words, a note has to have all of them (in any order).

// The text with no accents and no capital letters, to compare it.
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// The words of what the user typed, folded, without repeats and in the order they were typed.
export function parseQuery(query: string): string[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return [...new Set(words)]
}

// What counts for each word that is found. A match in the title is worth more than one in the
// text, and one at the start of a word more than one in the middle of it.
const TITLE_WORD_START = 12
const TITLE_ANYWHERE = 8
const TEXT_WORD_START = 4
const TEXT_ANYWHERE = 2

function startsAWord(text: string, term: string): boolean {
  let from = 0
  for (;;) {
    const at = text.indexOf(term, from)
    if (at === -1) return false
    if (at === 0 || /[^\p{L}\p{N}]/u.test(text.charAt(at - 1))) return true
    from = at + 1
  }
}

// How well a word matches the title or the text: 0 when it does not appear in either.
function scoreTerm(term: string, title: string, body: string): number {
  let score = 0
  if (title.includes(term)) score += startsAWord(title, term) ? TITLE_WORD_START : TITLE_ANYWHERE
  if (body.includes(term)) score += startsAWord(body, term) ? TEXT_WORD_START : TEXT_ANYWHERE
  return score
}

export type SearchHit = {
  note: Note
  // Bigger is a better match.
  score: number
}

export type SearchIndex = {
  // The notes that have all the words, the best matches first. Notes that match equally keep the
  // order they came in, so the order chosen by the user still counts. Nothing is found for an
  // empty search.
  // With `titleOnly` the words are looked for in the titles only.
  search: (notes: Note[], query: string, options?: { titleOnly?: boolean }) => SearchHit[]
}

type Entry = {
  updatedAt: number
  title: string
  content: string
  foldedTitle: string
  body: string
}

// Reading the text of a note means parsing it, so what was worked out is kept until the note
// changes. One index serves a whole screen.
export function createSearchIndex(): SearchIndex {
  const entries = new Map<string, Entry>()

  function entryOf(note: Note): Entry {
    const known = entries.get(note.id)
    if (
      known &&
      known.updatedAt === note.updatedAt &&
      known.title === note.title &&
      known.content === note.content
    ) {
      return known
    }
    const entry: Entry = {
      updatedAt: note.updatedAt,
      title: note.title,
      content: note.content,
      foldedTitle: fold(note.title),
      body: fold(contentToPlainText(note.content)),
    }
    entries.set(note.id, entry)
    return entry
  }

  return {
    search(notes, query, options) {
      const titleOnly = options?.titleOnly ?? false
      const terms = parseQuery(query)
      if (terms.length === 0) return []
      const live = new Set<string>()
      const hits: SearchHit[] = []
      for (const note of notes) {
        live.add(note.id)
        const { foldedTitle, body } = entryOf(note)
        let score = 0
        let all = true
        for (const term of terms) {
          const found = scoreTerm(term, foldedTitle, titleOnly ? '' : body)
          if (found === 0) {
            all = false
            break
          }
          score += found
        }
        if (all) hits.push({ note, score })
      }
      // Notes that are not there any more are forgotten, so the memory does not grow.
      for (const id of entries.keys()) if (!live.has(id)) entries.delete(id)
      // The sort is stable: equal scores keep the order of the notes.
      return hits.sort((a, b) => b.score - a.score)
    },
  }
}

// ---- Showing what was found ----

export type Segment = { text: string; match: boolean }

type Folded = { folded: string; start: number[]; end: number[] }

// The folded text, and for each letter of it where it came from in the original text, so what is
// found can be marked there even when folding changes the length (accents are taken apart).
function foldWithPositions(text: string): Folded {
  let folded = ''
  const start: number[] = []
  const end: number[] = []
  let at = 0
  for (const character of text) {
    const piece = fold(character)
    for (let i = 0; i < piece.length; i += 1) {
      start.push(at)
      end.push(at + character.length)
    }
    folded += piece
    at += character.length
  }
  return { folded, start, end }
}

// The places of the original text where any of the words is, joined when they touch.
function matchRanges(text: string, terms: readonly string[]): [number, number][] {
  const { folded, start, end } = foldWithPositions(text)
  const ranges: [number, number][] = []
  for (const term of terms) {
    if (term === '') continue
    let from = 0
    for (;;) {
      const at = folded.indexOf(term, from)
      if (at === -1) break
      ranges.push([start[at] ?? 0, end[at + term.length - 1] ?? text.length])
      from = at + 1
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  const joined: [number, number][] = []
  for (const range of ranges) {
    const last = joined[joined.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else joined.push([range[0], range[1]])
  }
  return joined
}

// The text cut in pieces, marking the ones that are the words that were searched for. `terms` are
// the words as parseQuery gives them.
export function highlightSegments(text: string, terms: readonly string[]): Segment[] {
  const segments: Segment[] = []
  let position = 0
  for (const [from, to] of matchRanges(text, terms)) {
    if (from > position) segments.push({ text: text.slice(position, from), match: false })
    segments.push({ text: text.slice(from, to), match: true })
    position = to
  }
  if (position < text.length) segments.push({ text: text.slice(position), match: false })
  return segments
}

const SNIPPET_LENGTH = 120
// How much of the text is shown before the first word found.
const SNIPPET_LEAD = 30

// The part of the text of a note where the words are found, on one line, cut with "…" when it is
// not the whole text, and with the words marked. It is null when the text has none of them (the
// note was found by its title, or it was not found).
export function matchSnippet(
  plainText: string,
  terms: readonly string[],
  length: number = SNIPPET_LENGTH,
): Segment[] | null {
  const text = plainText.replace(/\s+/g, ' ').trim()
  const first = matchRanges(text, terms)[0]
  if (!first) return null
  let from = Math.max(0, first[0] - SNIPPET_LEAD)
  // Do not start in the middle of a word.
  if (from > 0) {
    const space = text.indexOf(' ', from)
    if (space !== -1 && space < first[0]) from = space + 1
  }
  const to = Math.min(text.length, from + length)
  const window = text.slice(from, to).trim()
  const segments = highlightSegments(window, terms)
  if (from > 0) segments.unshift({ text: '…', match: false })
  if (to < text.length) segments.push({ text: '…', match: false })
  return segments
}
