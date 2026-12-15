import { describe, expect, it } from 'vitest'
import { looksLikeMarkdown, parseMarkdownText, protectMath, restoreMath } from './markdownPaste'

describe('looksLikeMarkdown', () => {
  it.each([
    '# Title',
    '### Step 1',
    '- item',
    '* item',
    '1. first',
    '2) second',
    '> quote',
    '```\ncode\n```',
    '---',
    'some **bold** text',
    'some __bold__ text',
    'some ~~gone~~ text',
    'some *italic* text',
    'some _italic_ text',
    'some `code` text',
    'a [link](https://example.com) here',
  ])('detects %j', (text) => {
    expect(looksLikeMarkdown(text)).toBe(true)
  })

  it.each([
    'Just a normal text',
    'line one\nline two',
    'It costs 5 * 3 * 2 in total',
    'a snake_case_name and another_one',
    'a - b = c',
    '2.5 is a number',
    'He said (wow) loudly',
    '',
  ])('does not detect %j', (text) => {
    expect(looksLikeMarkdown(text)).toBe(false)
  })
})

describe('protectMath', () => {
  it('takes the formulas out and leaves a word in their place', () => {
    const { markdown, formulas, prefix } = protectMath('If $x_1 * y_2$ then \\[ a_1 \\] holds')
    expect(formulas).toEqual([
      { kind: 'inline', latex: 'x_1 * y_2' },
      { kind: 'block', latex: 'a_1' },
    ])
    expect(markdown).toBe(`If ${prefix}0X then \n\n${prefix}1X\n\n holds`)
    expect(markdown).not.toContain('x_1')
  })

  it('does not touch formulas inside code', () => {
    const text = 'Use `$x$` or\n```\n\\[ y \\]\n```'
    const { markdown, formulas } = protectMath(text)
    expect(formulas).toEqual([])
    expect(markdown).toBe(text)
  })

  it('picks a word that is not already in the text', () => {
    const { prefix } = protectMath('the word JNMATH is here and $x$')
    expect(prefix).not.toBe('JNMATH')
  })

  it('returns the text as it is when it has no formulas', () => {
    expect(protectMath('# Title').markdown).toBe('# Title')
  })
})

describe('restoreMath', () => {
  const formulas = [
    { kind: 'inline' as const, latex: 'a' },
    { kind: 'block' as const, latex: 'b' },
  ]

  it('puts inline formulas back in the text', () => {
    expect(
      restoreMath(
        [{ type: 'paragraph', content: [{ type: 'text', text: 'x P0X y' }] }],
        formulas,
        'P',
      ),
    ).toEqual([
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'x ' },
          { type: 'inlineMath', attrs: { latex: 'a' } },
          { type: 'text', text: ' y' },
        ],
      },
    ])
  })

  it('turns a paragraph that only holds a block formula into a block formula', () => {
    expect(
      restoreMath([{ type: 'paragraph', content: [{ type: 'text', text: 'P1X' }] }], formulas, 'P'),
    ).toEqual([{ type: 'blockMath', attrs: { latex: 'b' } }])
  })

  it('cuts a paragraph around a block formula', () => {
    expect(
      restoreMath(
        [{ type: 'paragraph', content: [{ type: 'text', text: 'before P1X after' }] }],
        formulas,
        'P',
      ),
    ).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'before ' }] },
      { type: 'blockMath', attrs: { latex: 'b' } },
      { type: 'paragraph', content: [{ type: 'text', text: ' after' }] },
    ])
  })

  it('writes a block formula inline inside a heading', () => {
    expect(
      restoreMath(
        [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'T P1X' }] }],
        formulas,
        'P',
      ),
    ).toEqual([
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [
          { type: 'text', text: 'T ' },
          { type: 'inlineMath', attrs: { latex: 'b' } },
        ],
      },
    ])
  })

  it('finds formulas inside lists', () => {
    const list = {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'see P0X' }] }],
        },
      ],
    }
    const [restored] = restoreMath([list], formulas, 'P')
    expect(JSON.stringify(restored)).toContain('"inlineMath"')
  })
})

describe('parseMarkdownText', () => {
  it('returns null when the text is not markdown', () => {
    expect(parseMarkdownText('just text', () => ({ type: 'doc', content: [] }))).toBeNull()
  })

  it('returns null when the reader fails or finds nothing', () => {
    expect(
      parseMarkdownText('# T', () => {
        throw new Error('broken')
      }),
    ).toBeNull()
    expect(parseMarkdownText('# T', () => ({ type: 'doc', content: [] }))).toBeNull()
  })

  it('reads the markdown without the formulas, and puts them back', () => {
    let received = ''
    const blocks = parseMarkdownText('# Title $x_1$', (markdown) => {
      received = markdown
      return {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: markdown.replace('# ', '') }],
          },
        ],
      }
    })
    expect(received).not.toContain('x_1')
    expect(JSON.stringify(blocks)).toContain('"latex":"x_1"')
  })
})
