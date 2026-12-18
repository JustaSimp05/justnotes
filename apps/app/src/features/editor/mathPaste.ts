import type { JSONContent } from '@tiptap/react'
import { findPastedInlineMath } from './mathSyntax'

// Turns pasted content into formulas.
// - Text (for example from the copy button of an AI chat) written with \[ \], $$ $$,
//   \( \) or $ $. It can come as plain text, or inside the HTML of the clipboard.
// - HTML copied from pages that draw formulas (KaTeX, MathML, Gemini): the original
//   LaTeX is hidden inside the page, and it is used to make a real formula.

const MAYBE_MATH = /\\\[|\\\(|\$/
const DISPLAY_MATH = /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g

type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'inline'; latex: string }
  | { kind: 'block'; latex: string }

// Splits a text that has no block formulas into text and inline formulas.
function inlineSegments(text: string): Segment[] {
  const segments: Segment[] = []
  let position = 0
  for (const match of findPastedInlineMath(text)) {
    if (match.index > position) {
      segments.push({ kind: 'text', text: text.slice(position, match.index) })
    }
    segments.push({ kind: 'inline', latex: match.data.latex })
    position = match.index + match.text.length
  }
  if (position < text.length) segments.push({ kind: 'text', text: text.slice(position) })
  return segments
}

// Splits a text into text, inline formulas and block formulas, in order.
// Returns null when the text has no formulas.
export function splitMathText(text: string): Segment[] | null {
  if (!MAYBE_MATH.test(text)) return null
  const segments: Segment[] = []
  let position = 0
  for (const match of text.matchAll(DISPLAY_MATH)) {
    const latex = (match[1] ?? match[2]).trim()
    if (latex === '') continue
    segments.push(...inlineSegments(text.slice(position, match.index)))
    segments.push({ kind: 'block', latex })
    position = match.index + match[0].length
  }
  segments.push(...inlineSegments(text.slice(position)))
  return segments.some((segment) => segment.kind !== 'text') ? segments : null
}

// ---------------------------------------------------------------------------
// Plain text

function paragraphOf(segments: Segment[]): JSONContent {
  return {
    type: 'paragraph',
    content: segments.map((segment) =>
      segment.kind === 'text'
        ? { type: 'text', text: segment.text }
        : { type: 'inlineMath', attrs: { latex: segment.latex } },
    ),
  }
}

// Every non-empty line is a paragraph, like the editor does when it pastes plain text.
function paragraphs(text: string): JSONContent[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => paragraphOf(inlineSegments(line)))
}

// Returns the blocks of the pasted text, or null when the text has no formulas
// (then the editor pastes it in the usual way).
export function parseMathText(text: string): JSONContent[] | null {
  if (!splitMathText(text)) return null
  const blocks: JSONContent[] = []
  let position = 0
  for (const match of text.matchAll(DISPLAY_MATH)) {
    const latex = (match[1] ?? match[2]).trim()
    if (latex === '') continue
    blocks.push(...paragraphs(text.slice(position, match.index)))
    blocks.push({ type: 'blockMath', attrs: { latex } })
    position = match.index + match[0].length
  }
  blocks.push(...paragraphs(text.slice(position)))
  return blocks
}

// ---------------------------------------------------------------------------
// HTML

const BLOCK_SELECTOR = 'div[data-type="block-math"]'

// Where each kind of page keeps the LaTeX of its formulas.
const TEX_ANNOTATION = 'annotation[encoding="application/x-tex"]'

function latexOf(element: Element): string | null {
  const annotation = element.querySelector(TEX_ANNOTATION)
  const latex = (annotation?.textContent ?? element.getAttribute('data-math') ?? '').trim()
  return latex === '' ? null : latex
}

function formulaElement(document: Document, latex: string, isBlock: boolean): HTMLElement {
  const element = document.createElement(isBlock ? 'div' : 'span')
  element.setAttribute('data-type', isBlock ? 'block-math' : 'inline-math')
  element.setAttribute('data-latex', latex)
  return element
}

// Formulas drawn by KaTeX, MathML or Gemini: use the LaTeX they keep inside.
function convertDrawnFormulas(document: Document): boolean {
  let changed = false
  const replace = (selector: string, isBlock: (element: Element) => boolean) => {
    for (const element of Array.from(document.body.querySelectorAll(selector))) {
      if (!element.isConnected) continue
      const latex = latexOf(element)
      if (latex === null) continue
      const formula = formulaElement(document, latex, isBlock(element))
      element.replaceWith(formula)
      changed = true
    }
  }
  // KaTeX (used by most chat assistants and many sites): a display formula is wrapped in .katex-display.
  replace('.katex-display', () => true)
  replace('.katex', () => false)
  // Gemini and similar: the LaTeX is in a data-math attribute.
  replace('[data-math]', (element) => element.tagName === 'DIV' || /block/.test(element.className))
  // Plain MathML with the LaTeX stored as an annotation.
  replace('math', (element) => element.getAttribute('display') === 'block')
  return changed
}

// Formulas that are only text, like \[ x \] (what the copy button of an AI chat gives).
function convertWrittenFormulas(document: Document): boolean {
  let changed = false
  const walker = document.createTreeWalker(document.body, window.NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) texts.push(walker.currentNode as Text)
  for (const node of texts) {
    // Code must stay as it was written.
    if (node.parentElement?.closest('pre, code, script, style, [data-type]')) continue
    const segments = splitMathText(node.data)
    if (!segments) continue
    const fragment = document.createDocumentFragment()
    for (const segment of segments) {
      fragment.append(
        segment.kind === 'text'
          ? document.createTextNode(segment.text)
          : formulaElement(document, segment.latex, segment.kind === 'block'),
      )
    }
    node.replaceWith(fragment)
    changed = true
  }
  return changed
}

function isBlank(node: Node | null): boolean {
  return node !== null && node.nodeType === 3 && (node.textContent ?? '').trim() === ''
}

// Removes the line breaks that touch a block formula: the block is already on its own line.
function removeBreaksNextTo(block: Element, side: 'previousSibling' | 'nextSibling') {
  let node: Node | null = block[side]
  while (node && (isBlank(node) || (node as Element).tagName === 'BR')) {
    const next: Node | null = node[side]
    if ((node as Element).tagName === 'BR') node.parentNode?.removeChild(node)
    node = next
  }
}

// A block formula cannot live inside a <p>: the browser would cut the paragraph in two and
// leave empty paragraphs around it. A paragraph that only held formulas is replaced by them.
function tidyBlockFormulas(document: Document) {
  for (const block of Array.from(document.body.querySelectorAll(BLOCK_SELECTOR))) {
    removeBreaksNextTo(block, 'previousSibling')
    removeBreaksNextTo(block, 'nextSibling')
    const paragraph = block.parentElement
    if (paragraph?.tagName !== 'P') continue
    const children = Array.from(paragraph.childNodes)
    const onlyFormulas = children.every(
      (child) => isBlank(child) || (child instanceof Element && child.matches(BLOCK_SELECTOR)),
    )
    if (onlyFormulas) {
      paragraph.replaceWith(...children.filter((child) => child instanceof Element))
    }
  }
}

// Replaces the formulas of a copied page by the elements the editor understands.
// If the page has no formulas, it is returned exactly as it came.
export function convertMathHtml(html: string): string {
  const document = new window.DOMParser().parseFromString(html, 'text/html')
  const drawn = convertDrawnFormulas(document)
  const written = convertWrittenFormulas(document)
  if (!drawn && !written) return html
  tidyBlockFormulas(document)
  return document.body.innerHTML
}
