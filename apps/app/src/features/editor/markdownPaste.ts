import type { JSONContent } from '@tiptap/react'
import { splitMathText } from './mathPaste'

// Turns pasted text written in markdown (what the copy button of an AI chat gives) into the
// content of the editor: headings, bold, lists, quotes, code and so on.
// The formulas are taken out before the markdown is read, because the signs of a formula
// (x_1 * y_2) would be read as italic, and are put back afterwards as real formulas.

type Formula = { kind: 'inline' | 'block'; latex: string }

type Protected = {
  markdown: string
  formulas: Formula[]
  // The word that stands in the text for each formula: prefix + number + "X".
  prefix: string
}

// Code is written as it is: formulas inside it stay as text.
const CODE_PARTS = /(```[\s\S]*?```|`[^`\n]+`)/g

// A word without any markdown meaning, that is not already in the text.
function freePrefix(text: string): string {
  let prefix = 'JNMATH'
  while (text.includes(prefix)) prefix += 'Z'
  return prefix
}

export function protectMath(text: string): Protected {
  const prefix = freePrefix(text)
  const formulas: Formula[] = []
  const standIn = (formula: Formula) => {
    formulas.push(formula)
    return `${prefix}${formulas.length - 1}X`
  }
  const parts = text.split(CODE_PARTS).map((part, index) => {
    // The odd parts are the code that the split kept.
    if (index % 2 === 1) return part
    const segments = splitMathText(part)
    if (!segments) return part
    return segments
      .map((segment) => {
        if (segment.kind === 'text') return segment.text
        if (segment.kind === 'inline') return standIn(segment)
        // A block formula is a paragraph of its own.
        return `\n\n${standIn(segment)}\n\n`
      })
      .join('')
  })
  return { markdown: parts.join(''), formulas, prefix }
}

const MARKDOWN_SIGNS: RegExp[] = [
  /^ {0,3}#{1,6}[ \t]+\S/m, // # Heading
  /^ {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]+\S/m, // - item, 1. item
  /^ {0,3}>[ \t]?\S/m, // > quote
  /^ {0,3}(?:```|~~~)/m, // code block
  /^ {0,3}(?:-{3,}|\*{3,}|_{3,})[ \t]*$/m, // separator line
  /\*\*[^\s*](?:[^*\n]*[^\s*])?\*\*/, // **bold**
  /__[^\s_](?:[^_\n]*[^\s_])?__/, // __bold__
  /~~[^\s~](?:[^~\n]*[^\s~])?~~/, // ~~strikethrough~~
  /(?:^|[\s(])\*[^\s*](?:[^*\n]*[^\s*])?\*(?=$|[\s).,;:!?])/m, // *italic*
  /(?:^|[\s(])_[^\s_](?:[^_\n]*[^\s_])?_(?=$|[\s).,;:!?])/m, // _italic_
  /`[^`\n]+`/, // `code`
  /\[[^\]\n]+\]\(\S+?\)/, // [text](link)
  // A table: a line with bars, then the row of dashes that tells the columns (| --- | :---: |).
  /^ {0,3}[^\n]*\|[^\n]*\n {0,3}(?=[^\n]*\|)\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/m,
]

export function looksLikeMarkdown(text: string): boolean {
  return MARKDOWN_SIGNS.some((sign) => sign.test(text))
}

function tokenPattern(prefix: string): RegExp {
  return new RegExp(`${prefix}(\\d+)X`, 'g')
}

// The text node cut in pieces: text, and the formulas that were standing in it.
function splitText(text: string, formulas: Formula[], prefix: string): (string | Formula)[] {
  const pieces: (string | Formula)[] = []
  let position = 0
  for (const match of text.matchAll(tokenPattern(prefix))) {
    const formula = formulas[Number(match[1])]
    if (!formula) continue
    if (match.index > position) pieces.push(text.slice(position, match.index))
    pieces.push(formula)
    position = match.index + match[0].length
  }
  if (position < text.length) pieces.push(text.slice(position))
  return pieces
}

function inlineFormula(formula: Formula): JSONContent {
  return { type: 'inlineMath', attrs: { latex: formula.latex } }
}

// A paragraph with block formulas is cut: what is before, the formula, what is after.
function restoreParagraph(node: JSONContent, formulas: Formula[], prefix: string): JSONContent[] {
  const result: JSONContent[] = []
  let run: JSONContent[] = []
  const flush = () => {
    if (run.length > 0) result.push({ ...node, content: run })
    run = []
  }
  for (const child of node.content ?? []) {
    if (child.type !== 'text' || child.text === undefined) {
      run.push(child)
      continue
    }
    for (const piece of splitText(child.text, formulas, prefix)) {
      if (typeof piece === 'string') {
        run.push({ ...child, text: piece })
      } else if (piece.kind === 'block') {
        flush()
        result.push({ type: 'blockMath', attrs: { latex: piece.latex } })
      } else {
        run.push(inlineFormula(piece))
      }
    }
  }
  flush()
  return result
}

// Where a block formula cannot go (a heading, for example) it is written inline.
function restoreInline(node: JSONContent, formulas: Formula[], prefix: string): JSONContent {
  if (node.type === 'text' && node.text !== undefined) {
    return node
  }
  return { ...node, content: restoreInlineContent(node.content, formulas, prefix) }
}

function restoreInlineContent(
  content: JSONContent[] | undefined,
  formulas: Formula[],
  prefix: string,
): JSONContent[] | undefined {
  if (!content) return content
  return content.flatMap((child) => {
    if (child.type !== 'text' || child.text === undefined)
      return [restoreInline(child, formulas, prefix)]
    return splitText(child.text, formulas, prefix).map((piece) =>
      typeof piece === 'string' ? { ...child, text: piece } : inlineFormula(piece),
    )
  })
}

export function restoreMath(
  nodes: JSONContent[],
  formulas: Formula[],
  prefix: string,
): JSONContent[] {
  if (formulas.length === 0) return nodes
  return nodes.flatMap((node): JSONContent[] => {
    if (node.type === 'paragraph') return restoreParagraph(node, formulas, prefix)
    if (node.type === 'heading') return [restoreInline(node, formulas, prefix)]
    if (!node.content) return [node]
    return [{ ...node, content: restoreMath(node.content, formulas, prefix) }]
  })
}

export type MarkdownParser = (markdown: string) => JSONContent

// Returns the blocks of the pasted text, or null when the text is not markdown
// (then the editor pastes it in the usual way).
export function parseMarkdownText(text: string, parse: MarkdownParser): JSONContent[] | null {
  const { markdown, formulas, prefix } = protectMath(text)
  if (!looksLikeMarkdown(markdown)) return null
  let blocks: JSONContent[]
  try {
    blocks = parse(markdown).content ?? []
  } catch {
    return null
  }
  if (blocks.length === 0) return null
  return restoreMath(blocks, formulas, prefix)
}
