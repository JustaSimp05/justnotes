import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/react'
import { noteToPrintableHtml } from './printableNote'

const doc = (...content: JSONContent[]): string => JSON.stringify({ type: 'doc', content })
const p = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content })
const t = (text: string, ...marks: string[]): JSONContent =>
  marks.length === 0
    ? { type: 'text', text }
    : { type: 'text', text, marks: marks.map((type) => ({ type })) }
const none = async () => null
const html = async (content: string, title = '') => {
  const container = document.createElement('div')
  container.innerHTML = await noteToPrintableHtml({ title, content }, none)
  return container
}

describe('noteToPrintableHtml', () => {
  it('puts the title first and then the text with its format', async () => {
    const page = await html(doc(p(t('Hello '), t('world', 'bold'))), 'My note')
    expect(page.firstElementChild?.tagName).toBe('H1')
    expect(page.firstElementChild).toHaveTextContent('My note')
    expect(page.querySelector('p strong')).toHaveTextContent('world')
  })

  it('leaves out the title when there is none, and writes it as text, not as markup', async () => {
    expect((await html(doc(p(t('x'))), '  ')).querySelector('h1')).toBeNull()
    const page = await html(doc(p(t('x'))), '<b>bold</b>')
    expect(page.querySelector('h1 b')).toBeNull()
    expect(page.querySelector('h1')).toHaveTextContent('<b>bold</b>')
  })

  it('reads a note written before the rich editor', async () => {
    const page = await html('first\nsecond')
    expect([...page.querySelectorAll('p')].map((node) => node.textContent)).toEqual([
      'first',
      'second',
    ])
  })

  it('draws the formulas', async () => {
    const page = await html(
      doc(p(t('A '), { type: 'inlineMath', attrs: { latex: 'x^2' } }), {
        type: 'blockMath',
        attrs: { latex: '\\frac{1}{2}' },
      }),
    )
    expect(page.querySelector('[data-type="inline-math"] .katex')).not.toBeNull()
    expect(page.querySelector('[data-type="block-math"] .katex-display')).not.toBeNull()
  })

  it('keeps the table with its lines, colors, merged cells and alignment', async () => {
    const page = await html(
      doc({
        type: 'table',
        attrs: { borderStyle: 'outer', borderWidth: 3, borderColor: '#336699' },
        content: [
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableHeader',
                attrs: { colspan: 2, rowspan: 1, backgroundColor: '#ff0000', align: 'center' },
                content: [p(t('Title'))],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [p(t('a'))] },
              { type: 'tableCell', content: [p(t('b'))] },
            ],
          },
        ],
      }),
    )
    const table = page.querySelector('table')
    expect(table).toHaveAttribute('data-borders', 'outer')
    expect(table?.getAttribute('style')).toContain('--table-border-color: #336699')
    const head = page.querySelector('th')
    expect(head).toHaveAttribute('colspan', '2')
    expect(head).toHaveAttribute('data-align', 'center')
    expect(head?.getAttribute('style')).toContain('background-color')
    expect(page.querySelectorAll('td')).toHaveLength(2)
  })

  it('puts a picture inside the page, with its caption and size', async () => {
    const content = doc({
      type: 'image',
      attrs: { imageId: 'img-1', caption: 'A cat', width: 40 },
    })
    const container = document.createElement('div')
    container.innerHTML = await noteToPrintableHtml({ title: '', content }, async (id) =>
      id === 'img-1' ? new Blob(['abc'], { type: 'image/png' }) : null,
    )
    const image = container.querySelector('figure img') as HTMLImageElement
    expect(image.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
    expect(image.style.width).toBe('40%')
    expect(container.querySelector('figcaption')).toHaveTextContent('A cat')
  })

  it('leaves only the caption of a picture that is gone, and nothing if it has none', async () => {
    const gone = (caption: string) =>
      html(doc({ type: 'image', attrs: { imageId: 'lost', caption } }))
    const withCaption = await gone('Lost')
    expect(withCaption.querySelector('img')).toBeNull()
    expect(withCaption.querySelector('figcaption')).toHaveTextContent('Lost')
    const without = await gone('')
    expect(without.querySelector('figure')).toBeNull()
    expect(without.querySelector('img')).toBeNull()
  })
})
