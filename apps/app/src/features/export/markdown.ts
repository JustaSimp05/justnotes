import type { JSONContent } from '@tiptap/react'
import { parseContent } from '../editor/content'

// Turns a note into markdown text. It only reads the note; nothing is changed.
// Formulas stay as $...$ and $$...$$, so they read the same in any markdown app that has math.

export type MarkdownOptions = {
  // The path to write for a picture (for example "images/abc.png"), or null when the picture is
  // not part of the export. A picture without a path leaves only its caption.
  imagePath?: (imageId: string) => string | null
}

type Mark = NonNullable<JSONContent['marks']>[number]

// Signs that would change the meaning of the text anywhere in a line.
const INLINE_SIGNS = /[\\`*_[\]<~$]/g

function escapeText(text: string): string {
  return text.replace(INLINE_SIGNS, (sign) => `\\${sign}`)
}

// Signs that only matter at the start of a line: headings, quotes, lists and separators.
function escapeLineStarts(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/^(\s*)(#{1,6})(\s)/, '$1\\$2$3')
        .replace(/^(\s*)>/, '$1\\>')
        .replace(/^(\s*)([-+])(\s)/, '$1\\$2$3')
        .replace(/^(\s*)(\d{1,9})([.)])(\s)/, '$1$2\\$3$4')
        .replace(/^(\s*)([-=*_])(\2{2,}\s*)$/, '$1\\$2$3'),
    )
    .join('\n')
}

// The markers must touch the words, so the spaces at the edges go outside of them.
function wrap(text: string, open: string, close: string): string {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)
  if (!match || match[2] === '') return text
  return `${match[1]}${open}${match[2]}${close}${match[3]}`
}

function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : ''
  return `${fence}${pad}${text}${pad}${fence}`
}

function linkTarget(href: string): string {
  return href.replace(
    /[()\s<>]/g,
    (sign) => '%' + sign.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'),
  )
}

function hasMark(node: JSONContent, type: string): Mark | undefined {
  return node.marks?.find((mark) => mark.type === type)
}

function markKey(node: JSONContent): string {
  return JSON.stringify(node.marks ?? [])
}

// Two pieces of text next to each other with the same format are one piece, so a word that was
// edited in parts does not come out as **a****b**.
function mergeText(nodes: JSONContent[]): JSONContent[] {
  const merged: JSONContent[] = []
  for (const node of nodes) {
    const last = merged[merged.length - 1]
    if (node.type === 'text' && last?.type === 'text' && markKey(node) === markKey(last)) {
      merged[merged.length - 1] = { ...last, text: (last.text ?? '') + (node.text ?? '') }
    } else {
      merged.push(node)
    }
  }
  return merged
}

function textToMarkdown(node: JSONContent): string {
  const text = node.text ?? ''
  if (text === '') return ''
  const code = hasMark(node, 'code')
  let out = code ? codeSpan(text) : escapeText(text)
  if (hasMark(node, 'bold')) out = wrap(out, '**', '**')
  if (hasMark(node, 'italic')) out = wrap(out, '*', '*')
  if (hasMark(node, 'strike')) out = wrap(out, '~~', '~~')
  // Markdown has no underline; the tag is the usual way and it shows in most apps.
  if (hasMark(node, 'underline')) out = wrap(out, '<u>', '</u>')
  const link = hasMark(node, 'link')
  const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : ''
  if (href !== '') out = wrap(out, '[', `](${linkTarget(href)})`)
  return out
}

function inlineToMarkdown(nodes: JSONContent[] | undefined): string {
  const text = mergeText(nodes ?? [])
    .map((node) => {
      switch (node.type) {
        case 'text':
          return textToMarkdown(node)
        case 'hardBreak':
          return '\\\n'
        case 'inlineMath':
          return `$${String(node.attrs?.latex ?? '')}$`
        default:
          return inlineToMarkdown(node.content)
      }
    })
    .join('')
  return escapeLineStarts(text)
}

function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return text
    .split('\n')
    .map((line, index) => (index === 0 || line === '' ? line : pad + line))
    .join('\n')
}

function itemMarker(list: JSONContent, item: JSONContent, index: number): string {
  if (list.type === 'taskList') return item.attrs?.checked === true ? '- [x] ' : '- [ ] '
  if (list.type === 'orderedList') {
    const start = typeof list.attrs?.start === 'number' ? list.attrs.start : 1
    return `${start + index}. `
  }
  return '- '
}

function listToMarkdown(list: JSONContent, options: MarkdownOptions): string {
  return (list.content ?? [])
    .map((item, index) => {
      const marker = itemMarker(list, item, index)
      const children = item.content ?? []
      // The paragraphs of an item are separated by a blank line, a list inside it is not.
      let body = ''
      children.forEach((child, position) => {
        const text = blockToMarkdown(child, options)
        if (position === 0) body = text
        else body += (isList(child) ? '\n' : '\n\n') + text
      })
      return marker + indent(body, marker.length)
    })
    .join('\n')
}

function isList(node: JSONContent): boolean {
  return node.type === 'bulletList' || node.type === 'orderedList' || node.type === 'taskList'
}

function codeBlockToMarkdown(node: JSONContent): string {
  const code = (node.content ?? []).map((child) => child.text ?? '').join('')
  const longest = Math.max(2, ...(code.match(/`{3,}/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  const language = typeof node.attrs?.language === 'string' ? node.attrs.language : ''
  return `${fence}${language}\n${code}\n${fence}`
}

function imageToMarkdown(node: JSONContent, options: MarkdownOptions): string {
  const caption = typeof node.attrs?.caption === 'string' ? node.attrs.caption : ''
  const id = typeof node.attrs?.imageId === 'string' ? node.attrs.imageId : ''
  const path = id === '' ? null : (options.imagePath?.(id) ?? null)
  if (path === null) return escapeLineStarts(escapeText(caption))
  const alt = escapeText(caption).replace(/\n/g, ' ')
  return `![${alt}](${path})`
}

// What a cell says, on one line: its blocks are told apart by a line break, and a bar is escaped.
function cellToMarkdown(cell: JSONContent, options: MarkdownOptions): string {
  return (cell.content ?? [])
    .map((block) => blockToMarkdown(block, options).replace(/\n+/g, '<br>'))
    .filter((text) => text !== '')
    .join('<br>')
    .replace(/\|/g, '\\|')
}

const ALIGN_MARKS: Record<string, string> = { left: ':--', center: ':-:', right: '--:' }

// A table in markdown has one row of cells, the first being the header, and no merged cells. So a
// cell that spans columns or rows is written once, and the cells it covers are left empty.
function tableToMarkdown(table: JSONContent, options: MarkdownOptions): string {
  const rows: string[][] = []
  const aligns: string[] = []
  // The places that a cell of an upper row covers, by row and column.
  const covered = new Set<string>()
  const sourceRows = (table.content ?? []).filter((row) => row.type === 'tableRow')
  sourceRows.forEach((row, rowIndex) => {
    const line: string[] = []
    let column = 0
    for (const cell of row.content ?? []) {
      while (covered.has(`${rowIndex}:${column}`)) {
        line[column] = ''
        column += 1
      }
      const colspan = Math.max(1, Number(cell.attrs?.colspan ?? 1))
      const rowspan = Math.max(1, Number(cell.attrs?.rowspan ?? 1))
      line[column] = cellToMarkdown(cell, options)
      const align = typeof cell.attrs?.align === 'string' ? cell.attrs.align : ''
      if (aligns[column] === undefined && align in ALIGN_MARKS) aligns[column] = align
      for (let across = 0; across < colspan; across += 1) {
        for (let down = 0; down < rowspan; down += 1) {
          if (across === 0 && down === 0) continue
          covered.add(`${rowIndex + down}:${column + across}`)
        }
        if (across > 0) line[column + across] = ''
      }
      column += colspan
    }
    while (covered.has(`${rowIndex}:${column}`)) {
      line[column] = ''
      column += 1
    }
    rows.push(line)
  })
  const width = Math.max(0, ...rows.map((row) => row.length))
  if (width === 0) return ''
  const format = (row: string[]) =>
    `| ${Array.from({ length: width }, (_, index) => row[index] ?? '').join(' | ')} |`
  const marks = Array.from(
    { length: width },
    (_, index) => ALIGN_MARKS[aligns[index] ?? ''] ?? '---',
  )
  const [header, ...body] = rows
  return [format(header ?? []), `| ${marks.join(' | ')} |`, ...body.map(format)].join('\n')
}

function blockToMarkdown(node: JSONContent, options: MarkdownOptions): string {
  switch (node.type) {
    case 'table':
      return tableToMarkdown(node, options)
    case 'paragraph':
      return inlineToMarkdown(node.content)
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)))
      return `${'#'.repeat(level)} ${inlineToMarkdown(node.content)}`.trimEnd()
    }
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return listToMarkdown(node, options)
    case 'blockquote':
      return blocksToMarkdown(node.content, options)
        .split('\n')
        .map((line) => (line === '' ? '>' : `> ${line}`))
        .join('\n')
    case 'codeBlock':
      return codeBlockToMarkdown(node)
    case 'horizontalRule':
      return '---'
    case 'blockMath':
      return `$$\n${String(node.attrs?.latex ?? '')}\n$$`
    case 'image':
      return imageToMarkdown(node, options)
    default:
      return node.content ? blocksToMarkdown(node.content, options) : inlineToMarkdown([node])
  }
}

function blocksToMarkdown(nodes: JSONContent[] | undefined, options: MarkdownOptions): string {
  return (nodes ?? [])
    .map((node) => blockToMarkdown(node, options))
    .filter((text) => text !== '')
    .join('\n\n')
}

// The ids of the pictures that a note shows, in the order they appear, without repeats.
export function imageIdsOfContent(content: string): string[] {
  const ids: string[] = []
  const visit = (node: JSONContent) => {
    const id = node.type === 'image' ? node.attrs?.imageId : undefined
    if (typeof id === 'string' && id !== '' && !ids.includes(id)) ids.push(id)
    node.content?.forEach(visit)
  }
  visit(parseContent(content))
  return ids
}

// The whole note: the title as a first-level heading and then the body. A note without title
// starts with its body.
export function noteToMarkdown(
  note: { title: string; content: string },
  options: MarkdownOptions = {},
): string {
  const title = note.title.trim()
  const body = blocksToMarkdown(parseContent(note.content).content, options).replace(/\s+$/, '')
  const parts = [title === '' ? '' : `# ${escapeLineStarts(escapeText(title))}`, body].filter(
    (part) => part !== '',
  )
  return parts.length === 0 ? '' : `${parts.join('\n\n')}\n`
}
