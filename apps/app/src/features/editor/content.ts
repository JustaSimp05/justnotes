import type { JSONContent } from '@tiptap/react'

// Note.content is a string. New notes store the editor document as JSON text.
// Notes created before the rich editor store plain text, which is read as paragraphs.

export function emptyDocument(): JSONContent {
  return { type: 'doc', content: [{ type: 'paragraph' }] }
}

function isDocument(value: unknown): value is JSONContent {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'doc' &&
    Array.isArray((value as { content?: unknown }).content)
  )
}

function paragraphFromLine(line: string): JSONContent {
  return line === ''
    ? { type: 'paragraph' }
    : { type: 'paragraph', content: [{ type: 'text', text: line }] }
}

export function plainTextToDocument(text: string): JSONContent {
  if (text === '') return emptyDocument()
  return { type: 'doc', content: text.split(/\r?\n/).map(paragraphFromLine) }
}

export function parseContent(content: string): JSONContent {
  if (content.trimStart().startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(content)
      if (isDocument(parsed)) return parsed
    } catch {
      // Not JSON: it is plain text that happens to start with a brace.
    }
  }
  return plainTextToDocument(content)
}

export function serializeContent(document: JSONContent): string {
  return JSON.stringify(document)
}

function collectText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  // Formulas are kept as LaTeX between dollar signs, so they are not lost in previews or search.
  if (node.type === 'inlineMath') return '$' + String(node.attrs?.latex ?? '') + '$'
  if (node.type === 'blockMath') return '$$' + String(node.attrs?.latex ?? '') + '$$'
  // A picture has no text, but its caption does.
  if (node.type === 'image') return String(node.attrs?.caption ?? '')
  // The cells of a row are told apart by a space and the rows by a line, so the words of two cells
  // do not stick together in previews and search.
  if (node.type === 'tableRow') return (node.content ?? []).map(collectText).join(' ')
  if (node.type === 'table') return (node.content ?? []).map(collectText).join('\n')
  return (node.content ?? []).map(collectText).join('')
}

// Text of the note without formatting, one line per top-level block.
// Useful for previews and, later, for search.
export function contentToPlainText(content: string): string {
  const document = parseContent(content)
  return (document.content ?? []).map(collectText).join('\n')
}
