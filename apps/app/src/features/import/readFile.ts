import { Editor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/react'
import { Markdown } from '@tiptap/markdown'
import { plainTextToDocument, serializeContent } from '../editor/content'
import { createContentExtensions } from '../editor/contentExtensions'
import { protectMath, restoreMath } from '../editor/markdownPaste'
import { PlainEmphasis } from '../editor/plainEmphasis'
import { NO_LABELS } from '../export/printableNote'

// Turns a .md or .txt file into the title and the content of a note.

export type ImportedNote = { title: string; content: string }

const MARKDOWN_FILE = /\.(md|markdown)$/i
const ACCEPTED_FILE = /\.(md|markdown|txt)$/i

export const isImportable = (fileName: string) => ACCEPTED_FILE.test(fileName)

// Files are read as UTF-8. Older text files of Windows are not, and would show broken accents.
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

// Code is kept apart (the odd pieces), so what is written inside it is not touched.
const CODE = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/
const PICTURE = /!\[([^\]\n]*)\]\(([^)\n]*)\)/g

// A picture of a markdown file is a path or an address the note cannot keep, so what was written
// about it stays as text.
const withoutPictures = (text: string) =>
  text
    .split(CODE)
    .map((piece, index) => (index % 2 === 1 ? piece : piece.replace(PICTURE, '$1 $2')))
    .join('')

// Null when the text cannot be read as markdown: then it is kept as it was written.
function markdownToDocument(text: string): JSONContent | null {
  const editor = new Editor({
    extensions: [
      ...createContentExtensions({ imageLabels: NO_LABELS }),
      Markdown.configure({ markedOptions: { breaks: true } }),
      PlainEmphasis,
    ],
  })
  try {
    const { markdown, formulas, prefix } = protectMath(withoutPictures(text))
    const parsed = editor.markdown?.parse(markdown).content ?? []
    if (parsed.length === 0) return null
    const document = { type: 'doc', content: restoreMath(parsed, formulas, prefix) }
    editor.schema.nodeFromJSON(document).check()
    return document
  } catch {
    return null
  } finally {
    editor.destroy()
  }
}

const textOf = (node: JSONContent): string =>
  node.type === 'text' ? (node.text ?? '') : (node.content ?? []).map(textOf).join('')

export function fileToNote(fileName: string, text: string): ImportedNote {
  const name = fileName.replace(ACCEPTED_FILE, '')
  const parsed = MARKDOWN_FILE.test(fileName) ? markdownToDocument(text) : null
  if (!parsed) return { title: name, content: serializeContent(plainTextToDocument(text)) }
  const [first, ...rest] = parsed.content ?? []
  // A heading of the first level at the start is the title, as in the files this app exports.
  const heading = first?.type === 'heading' && first.attrs?.level === 1 ? textOf(first).trim() : ''
  if (heading === '') return { title: name, content: serializeContent(parsed) }
  const body = rest.length > 0 ? rest : [{ type: 'paragraph' }]
  return { title: heading, content: serializeContent({ type: 'doc', content: body }) }
}
