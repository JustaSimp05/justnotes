import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/react'
import { imageIdsOfContent, noteToMarkdown } from './markdown'

const doc = (...content: JSONContent[]): string => JSON.stringify({ type: 'doc', content })
const p = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content })
const t = (text: string, ...marks: string[]): JSONContent =>
  marks.length === 0
    ? { type: 'text', text }
    : { type: 'text', text, marks: marks.map((type) => ({ type })) }
const md = (content: string, title = '') => noteToMarkdown({ title, content })

describe('noteToMarkdown', () => {
  it('puts the title first as a heading and the paragraphs after it', () => {
    expect(md(doc(p(t('One')), p(t('Two'))), 'My note')).toBe('# My note\n\nOne\n\nTwo\n')
  })

  it('leaves out the title when there is none and gives nothing for an empty note', () => {
    expect(md(doc(p(t('Only body'))), '  ')).toBe('Only body\n')
    expect(md(doc({ type: 'paragraph' }))).toBe('')
  })

  it('reads a note written before the rich editor as paragraphs', () => {
    expect(md('first\nsecond')).toBe('first\n\nsecond\n')
  })

  it('writes bold, italic, strikethrough, underline and code', () => {
    const content = doc(
      p(
        t('a', 'bold'),
        t(' '),
        t('b', 'italic'),
        t(' '),
        t('c', 'strike'),
        t(' '),
        t('d', 'underline'),
        t(' '),
        t('e', 'code'),
      ),
    )
    expect(md(content)).toBe('**a** *b* ~~c~~ <u>d</u> `e`\n')
  })

  it('combines marks and keeps the spaces outside of the markers', () => {
    expect(md(doc(p(t('x '), t(' wow ', 'bold', 'italic'), t('y'))))).toBe('x  ***wow*** y\n')
  })

  it('joins text of the same format that was written in parts', () => {
    expect(md(doc(p(t('he', 'bold'), t('llo', 'bold'))))).toBe('**hello**\n')
  })

  it('writes links and keeps odd characters of the address safe', () => {
    const link = {
      type: 'text',
      text: 'site',
      marks: [{ type: 'link', attrs: { href: 'https://a.com/x (1)' } }],
    }
    expect(md(doc(p(link)))).toBe('[site](https://a.com/x%20%281%29)\n')
  })

  it('escapes what would be read as markdown', () => {
    expect(md(doc(p(t('2 * 3 * 4 and snake_case [x] <b> $5'))))).toBe(
      '2 \\* 3 \\* 4 and snake\\_case \\[x\\] \\<b> \\$5\n',
    )
    expect(
      md(
        doc(
          p(t('# not a heading')),
          p(t('1. not a list')),
          p(t('- nor this')),
          p(t('> nor a quote')),
          p(t('---')),
        ),
      ),
    ).toBe('\\# not a heading\n\n1\\. not a list\n\n\\- nor this\n\n\\> nor a quote\n\n\\---\n')
  })

  it('writes code with backticks inside without breaking it', () => {
    expect(md(doc(p(t('a`b', 'code'))))).toBe('``a`b``\n')
  })

  it('writes headings, quotes, rules and line breaks', () => {
    const content = doc(
      { type: 'heading', attrs: { level: 2 }, content: [t('Part')] },
      { type: 'blockquote', content: [p(t('quoted')), p(t('again'))] },
      { type: 'horizontalRule' },
      p(t('a'), { type: 'hardBreak' }, t('b')),
    )
    expect(md(content)).toBe('## Part\n\n> quoted\n>\n> again\n\n---\n\na\\\nb\n')
  })

  it('writes code blocks with their language and a fence longer than the code', () => {
    const block = (language: string | null, code: string): JSONContent => ({
      type: 'codeBlock',
      attrs: { language },
      content: [t(code)],
    })
    expect(md(doc(block('ts', 'const a = 1')))).toBe('```ts\nconst a = 1\n```\n')
    expect(md(doc(block(null, '```\nx\n```')))).toBe('````\n```\nx\n```\n````\n')
  })

  it('writes bullet, numbered and task lists, also nested', () => {
    const item = (...content: JSONContent[]): JSONContent => ({ type: 'listItem', content })
    const content = doc(
      {
        type: 'bulletList',
        content: [
          item(p(t('one')), {
            type: 'orderedList',
            attrs: { start: 3 },
            content: [item(p(t('deep')))],
          }),
          item(p(t('two'))),
        ],
      },
      {
        type: 'taskList',
        content: [
          { type: 'taskItem', attrs: { checked: true }, content: [p(t('done'))] },
          { type: 'taskItem', attrs: { checked: false }, content: [p(t('todo'))] },
        ],
      },
    )
    expect(md(content)).toBe('- one\n  3. deep\n- two\n\n- [x] done\n- [ ] todo\n')
  })

  it('writes formulas as LaTeX between dollar signs', () => {
    const content = doc(p(t('Energy '), { type: 'inlineMath', attrs: { latex: 'E=mc^2' } }), {
      type: 'blockMath',
      attrs: { latex: '\\int_0^1 x\\,dx' },
    })
    expect(md(content)).toBe('Energy $E=mc^2$\n\n$$\n\\int_0^1 x\\,dx\n$$\n')
  })

  it('links the pictures that have a path and keeps only the caption of the others', () => {
    const image = (imageId: string, caption: string): JSONContent => ({
      type: 'image',
      attrs: { imageId, caption },
    })
    const content = doc(image('a1', 'A [cat]'), image('b2', 'Gone'), image('c3', ''))
    const imagePath = (id: string) => (id === 'a1' ? 'images/a1.png' : null)
    expect(noteToMarkdown({ title: '', content }, { imagePath })).toBe(
      '![A \\[cat\\]](images/a1.png)\n\nGone\n',
    )
  })

  it('does not change the note', () => {
    const content = doc(p(t('x', 'bold')))
    const note = { title: 'T', content }
    noteToMarkdown(note)
    expect(note).toEqual({ title: 'T', content })
  })
})

describe('imageIdsOfContent', () => {
  it('lists the pictures once each in the order they appear', () => {
    const image = (imageId: string): JSONContent => ({ type: 'image', attrs: { imageId } })
    const content = doc(
      image('b'),
      p(t('x')),
      { type: 'blockquote', content: [image('a')] },
      image('b'),
    )
    expect(imageIdsOfContent(content)).toEqual(['b', 'a'])
  })

  it('finds none in plain text', () => {
    expect(imageIdsOfContent('just text')).toEqual([])
  })
})

describe('tables', () => {
  const cell = (
    type: 'tableHeader' | 'tableCell',
    content: JSONContent[],
    attrs = {},
  ): JSONContent => ({
    type,
    attrs,
    content: [p(...content)],
  })
  const header = (text: string, attrs = {}) => cell('tableHeader', [t(text)], attrs)
  const data = (text: string, attrs = {}) => cell('tableCell', [t(text)], attrs)
  const row = (...cells: JSONContent[]): JSONContent => ({ type: 'tableRow', content: cells })
  const table = (...rows: JSONContent[]): JSONContent => ({ type: 'table', content: rows })

  it('writes a table with its header row and the row of dashes', () => {
    const content = doc(
      table(
        row(header('Name'), header('Age')),
        row(data('Ana'), data('20')),
        row(data('Luis'), data('31')),
      ),
    )
    expect(md(content)).toBe('| Name | Age |\n| --- | --- |\n| Ana | 20 |\n| Luis | 31 |\n')
  })

  it('keeps the alignment of the columns', () => {
    const content = doc(
      table(
        row(
          header('A', { align: 'left' }),
          header('B', { align: 'center' }),
          header('C', { align: 'right' }),
          header('D'),
        ),
        row(data('1'), data('2'), data('3'), data('4')),
      ),
    )
    expect(md(content)).toBe('| A | B | C | D |\n| :-- | :-: | --: | --- |\n| 1 | 2 | 3 | 4 |\n')
  })

  it('writes the first row as the header even when it is not made of header cells', () => {
    const content = doc(table(row(data('a'), data('b')), row(data('c'), data('d'))))
    expect(md(content)).toBe('| a | b |\n| --- | --- |\n| c | d |\n')
  })

  it('writes the formatting of the cells, and escapes the bars', () => {
    const content = doc(
      table(
        row(header('Item'), header('Note')),
        row(
          cell('tableCell', [t('Bold', 'bold')]),
          cell('tableCell', [
            t('a | b'),
            t(' '),
            t('x', 'code'),
            { type: 'inlineMath', attrs: { latex: 'x^2' } },
          ]),
        ),
      ),
    )
    expect(md(content)).toBe('| Item | Note |\n| --- | --- |\n| **Bold** | a \\| b `x`$x^2$ |\n')
  })

  it('puts the paragraphs of a cell on one line, separated by a line break', () => {
    const twoParagraphs: JSONContent = {
      type: 'tableCell',
      attrs: {},
      content: [p(t('one')), p(t('two'))],
    }
    const content = doc(table(row(header('A')), row(twoParagraphs)))
    expect(md(content)).toBe('| A |\n| --- |\n| one<br>two |\n')
  })

  it('writes a merged cell once and leaves the cells it covers empty', () => {
    const content = doc(
      table(
        row(header('Title', { colspan: 2 }), header('Other')),
        row(data('tall', { rowspan: 2 }), data('b'), data('c')),
        row(data('d'), data('e')),
      ),
    )
    expect(md(content)).toBe(
      '| Title |  | Other |\n| --- | --- | --- |\n| tall | b | c |\n|  | d | e |\n',
    )
  })

  it('keeps the text around the table', () => {
    const content = doc(p(t('Before')), table(row(header('A')), row(data('1'))), p(t('After')))
    expect(md(content)).toBe('Before\n\n| A |\n| --- |\n| 1 |\n\nAfter\n')
  })

  it('leaves out a table that has no cells', () => {
    expect(md(doc(p(t('x')), table()))).toBe('x\n')
  })
})
