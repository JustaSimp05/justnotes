import { highlightSegments } from './search'

// A text with the words that were searched for marked. The browser paints <mark> in yellow, which
// is reserved for conflicts, so it is drawn with bold letters and an underline instead.
export function Highlighted({
  text,
  terms,
  segments,
}: {
  text: string
  terms: readonly string[]
  // Pieces already cut, for a text that was shortened.
  segments?: { text: string; match: boolean }[]
}) {
  const pieces = segments ?? highlightSegments(text, terms)
  return (
    <>
      {pieces.map((piece, index) =>
        piece.match ? (
          <mark
            key={index}
            className="bg-transparent font-semibold text-ink underline decoration-accent decoration-2 underline-offset-2"
          >
            {piece.text}
          </mark>
        ) : (
          piece.text
        ),
      )}
    </>
  )
}
