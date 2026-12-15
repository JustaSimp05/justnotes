// Finds LaTeX formulas written between dollar signs in plain text.
//
// Rules, like in Pandoc and most notes apps:
// - The opening $ is followed by something that is not a space, and the closing $ is
//   preceded by something that is not a space. So "costs $5 and $10" is not a formula.
// - A $ written as \$ is a normal dollar sign.
// - $$ is not an inline formula: it is reserved for block formulas.
// - A plain number between dollar signs ($100$) is not a formula.

export type MathMatch = {
  index: number
  text: string
  data: { latex: string }
}

const SINGLE_DOLLAR = /\$([^\s$](?:[^$\n]*?[^\s$])?)\$(?!\d)/g
const TYPED_DOLLAR = /\$([^\s$](?:[^$\n]*?[^\s$])?)\$$/
const PAREN_DELIMITERS = /\\\(\s*([^\n]+?)\s*\\\)/g

function isEscapedOrDoubled(text: string, index: number): boolean {
  const before = index > 0 ? text[index - 1] : ''
  return before === '$' || before === '\\'
}

function isPlainNumber(latex: string): boolean {
  return /^\d+([.,]\d+)?$/.test(latex)
}

// Used while typing: the formula must end exactly where the text ends.
export function findTypedInlineMath(text: string): MathMatch | null {
  const match = TYPED_DOLLAR.exec(text)
  if (!match || isEscapedOrDoubled(text, match.index) || isPlainNumber(match[1])) return null
  return { index: match.index, text: match[0], data: { latex: match[1] } }
}

// Used when text is pasted: every formula in the text, written as $...$ or \(...\).
export function findPastedInlineMath(text: string): MathMatch[] {
  const matches: MathMatch[] = []
  for (const match of text.matchAll(SINGLE_DOLLAR)) {
    const end = match.index + match[0].length
    if (isEscapedOrDoubled(text, match.index) || text[end] === '$' || isPlainNumber(match[1])) {
      continue
    }
    matches.push({ index: match.index, text: match[0], data: { latex: match[1] } })
  }
  for (const match of text.matchAll(PAREN_DELIMITERS)) {
    matches.push({ index: match.index, text: match[0], data: { latex: match[1] } })
  }
  return matches.sort((a, b) => a.index - b.index)
}

// Used while typing a block formula: the whole text of the line must be the formula,
// written as $$...$$ or \[...\].
export function findTypedBlockMath(text: string): MathMatch | null {
  const match = /^(?:\$\$([^$\n]+)\$\$|\\\[\s*([^\n]+?)\s*\\\])$/.exec(text)
  const latex = match?.[1] ?? match?.[2]
  if (!match || latex === undefined || latex.trim() === '') return null
  return { index: 0, text: match[0], data: { latex: latex.trim() } }
}
