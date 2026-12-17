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
  search: (notes: Note[], query: string) => SearchHit[]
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
    search(notes, query) {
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
          const found = scoreTerm(term, foldedTitle, body)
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
