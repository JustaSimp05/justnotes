import type { JSONContent } from '@tiptap/react'
import { parseContent } from '../editor/content'

// A note as text to send to another app: no markdown signs, but lists keep their bullets and
// numbers, so they still read as lists. Pictures are not text: only their captions go.

function inline(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return '\n'
  if (node.type === 'inlineMath') return `$${String(node.attrs?.latex ?? '')}$`
  return (node.content ?? []).map(inline).join('')
}

function listLines(list: JSONContent): string[] {
  const start = Number(list.attrs?.start ?? 1)
  return (list.content ?? []).flatMap((item, index) => {
    const bullet =
      list.type === 'orderedList'
        ? `${start + index}. `
        : list.type === 'taskList'
          ? item.attrs?.checked
            ? '☑ '
            : '☐ '
          : '• '
    const [first = '', ...rest] = (item.content ?? []).flatMap(blockLines)
    // What hangs from the item goes under its text.
    return [bullet + first, ...rest.map((line) => `  ${line}`)]
  })
}

function blockLines(node: JSONContent): string[] {
  switch (node.type) {
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return listLines(node)
    case 'blockMath':
      return [`$$${String(node.attrs?.latex ?? '')}$$`]
    case 'image':
      return node.attrs?.caption ? [String(node.attrs.caption)] : []
    case 'table':
      return (node.content ?? []).map((row) =>
        (row.content ?? []).map((cell) => (cell.content ?? []).map(inline).join(' ')).join(' | '),
      )
    case 'blockquote':
      return (node.content ?? []).flatMap(blockLines)
    default:
      return inline(node).split('\n')
  }
}

export function noteToShareText(note: { title: string; content: string }): string {
  const body = (parseContent(note.content).content ?? []).flatMap(blockLines).join('\n').trim()
  return [note.title.trim(), body].filter((part) => part !== '').join('\n\n')
}
