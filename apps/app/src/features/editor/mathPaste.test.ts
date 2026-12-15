import { describe, expect, it } from 'vitest'
import { convertMathHtml, parseMathText } from './mathPaste'

const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
const text = (value: string) => ({ type: 'text', text: value })
const inline = (latex: string) => ({ type: 'inlineMath', attrs: { latex } })
const block = (latex: string) => ({ type: 'blockMath', attrs: { latex } })

describe('parseMathText', () => {
  it('returns null when the text has no formulas', () => {
    expect(parseMathText('Just a normal text')).toBeNull()
    expect(parseMathText('It costs $5 and then $10 more')).toBeNull()
  })

  it('reads the text copied from an AI chat with \\[ \\] on each line', () => {
    expect(parseMathText('Solve:\n\\[ x=\\frac{18,000}{300} \\]\n\\[ \\boxed{x=60} \\]')).toEqual([
      paragraph(text('Solve:')),
      block('x=\\frac{18,000}{300}'),
      block('\\boxed{x=60}'),
    ])
  })

  it('reads a formula written over several lines', () => {
    expect(parseMathText('\\[\nx = 1\n\\]')).toEqual([block('x = 1')])
    expect(parseMathText('$$\na + b\n= c\n$$')).toEqual([block('a + b\n= c')])
  })

  it('keeps the text before and after a block formula in its own paragraphs', () => {
    expect(parseMathText('Then \\[ x \\] because it is true')).toEqual([
      paragraph(text('Then')),
      block('x'),
      paragraph(text('because it is true')),
    ])
  })

  it('reads inline formulas in both styles inside a paragraph', () => {
    expect(parseMathText('If $a=1$ and \\(b=2\\) then done')).toEqual([
      paragraph(text('If '), inline('a=1'), text(' and '), inline('b=2'), text(' then done')),
    ])
  })

  it('keeps every line as its own paragraph and drops empty lines', () => {
    expect(parseMathText('first $x$\n\n\nsecond')).toEqual([
      paragraph(text('first '), inline('x')),
      paragraph(text('second')),
    ])
  })

  it('ignores empty formulas', () => {
    expect(parseMathText('\\[   \\]')).toBeNull()
  })

  it('works with Windows line breaks', () => {
    expect(parseMathText('a\r\n\\[ x \\]\r\nb')).toEqual([
      paragraph(text('a')),
      block('x'),
      paragraph(text('b')),
    ])
  })
})

describe('convertMathHtml', () => {
  const katex = (latex: string, display = false) => {
    const inner = `<span class="katex"><span class="katex-mathml"><math><semantics><mrow></mrow><annotation encoding="application/x-tex">${latex}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true">rendered</span></span>`
    return display ? `<span class="katex-display">${inner}</span>` : inner
  }

  it('turns a KaTeX inline formula into an inline formula element', () => {
    const html = convertMathHtml(`<p>Area ${katex('x^2')} done</p>`)
    expect(html).toContain('data-type="inline-math"')
    expect(html).toContain('data-latex="x^2"')
    expect(html).not.toContain('rendered')
  })

  it('turns a KaTeX display formula into a block formula element', () => {
    const html = convertMathHtml(`<p>${katex('\\frac{a}{b}', true)}</p>`)
    expect(html).toContain('data-type="block-math"')
    expect(html).toContain('data-latex="\\frac{a}{b}"')
    expect(html).not.toContain('inline-math')
  })

  it('puts a block formula in place of the paragraph that only held it', () => {
    const html = convertMathHtml('<p>Before</p><p>' + katex('x', true) + '</p><p>After</p>')
    expect(html).toBe('<p>Before</p><div data-type="block-math" data-latex="x"></div><p>After</p>')
  })

  it('reads the LaTeX kept in a data-math attribute', () => {
    const html = convertMathHtml(
      '<p><span data-math="y^2" class="math-inline">y2</span></p><div data-math="z=1" class="math-block">z=1</div>',
    )
    expect(html).toContain('data-type="inline-math"')
    expect(html).toContain('data-latex="y^2"')
    expect(html).toContain('data-type="block-math"')
    expect(html).toContain('data-latex="z=1"')
  })

  it('reads plain MathML with a LaTeX annotation', () => {
    const html = convertMathHtml(
      '<math display="block"><semantics><mrow></mrow><annotation encoding="application/x-tex">a+b</annotation></semantics></math>',
    )
    expect(html).toContain('data-type="block-math"')
    expect(html).toContain('data-latex="a+b"')
  })

  it('keeps the rest of the page untouched', () => {
    const html = convertMathHtml(`<h2>Title</h2><p><strong>Bold</strong> ${katex('x')}</p>`)
    expect(html).toContain('<h2>Title</h2>')
    expect(html).toContain('<strong>Bold</strong>')
  })

  it('leaves a formula without LaTeX as it is', () => {
    expect(convertMathHtml('<p><span class="katex">no source</span></p>')).toContain('no source')
  })
})

describe('convertMathHtml with formulas written as text', () => {
  it('turns a paragraph that only holds \\[ ... \\] into a block formula', () => {
    const html = convertMathHtml(
      '<p><strong>1. Write it:</strong></p><p>\\[ \\frac{18,000}{300} \\]</p>',
    )
    expect(html).toBe(
      '<p><strong>1. Write it:</strong></p><div data-type="block-math" data-latex="\\frac{18,000}{300}"></div>',
    )
  })

  it('splits a paragraph that has text, line breaks and a block formula', () => {
    const html = convertMathHtml('<p><strong>Step</strong><br>\\[ x \\]<br>then text</p>')
    expect(html).toBe(
      '<p><strong>Step</strong><div data-type="block-math" data-latex="x"></div>then text</p>',
    )
  })

  it('turns inline formulas inside a paragraph into inline formulas', () => {
    const html = convertMathHtml('<p>If $a=1$ and \\(b=2\\) then</p>')
    expect(html).toBe(
      '<p>If <span data-type="inline-math" data-latex="a=1"></span> and <span data-type="inline-math" data-latex="b=2"></span> then</p>',
    )
  })

  it('also handles several block formulas in a row', () => {
    const html = convertMathHtml('<p>\\[ a \\]<br>\\[ b \\]</p>')
    expect(html).toBe(
      '<div data-type="block-math" data-latex="a"></div><div data-type="block-math" data-latex="b"></div>',
    )
  })

  it('does not change code', () => {
    const page = '<pre><code>\\[ x \\] and $y$</code></pre>'
    expect(convertMathHtml(page)).toBe(page)
  })

  it('returns a page without formulas exactly as it came', () => {
    const page = '<h2>Title</h2><p>It costs $5 and $10</p>'
    expect(convertMathHtml(page)).toBe(page)
  })
})
