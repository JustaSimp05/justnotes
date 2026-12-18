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
