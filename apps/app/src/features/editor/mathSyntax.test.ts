import { describe, expect, it } from 'vitest'
import { findPastedInlineMath, findTypedBlockMath, findTypedInlineMath } from './mathSyntax'

describe('findTypedInlineMath', () => {
  it('finds a formula that ends where the text ends', () => {
    expect(findTypedInlineMath('Area: $x^2$')).toEqual({
      index: 6,
      text: '$x^2$',
      data: { latex: 'x^2' },
    })
  })

  it('finds formulas with LaTeX commands and braces', () => {
    expect(findTypedInlineMath('$\\frac{a}{b}$')?.data.latex).toBe('\\frac{a}{b}')
    expect(findTypedInlineMath('$\\sum_{i=1}^{n} i$')?.data.latex).toBe('\\sum_{i=1}^{n} i')
  })

  it('allows spaces inside the formula', () => {
    expect(findTypedInlineMath('$a + b = c$')?.data.latex).toBe('a + b = c')
  })

  it('does not treat prices as formulas', () => {
    expect(findTypedInlineMath('it costs $5 and $')).toBeNull()
    expect(findTypedInlineMath('from $5 to $')).toBeNull()
  })

  it('ignores an empty pair and spaces next to the dollar signs', () => {
    expect(findTypedInlineMath('$$')).toBeNull()
    expect(findTypedInlineMath('$ x$')).toBeNull()
    expect(findTypedInlineMath('$x $')).toBeNull()
  })

  it('leaves $$ for block formulas and respects \\$', () => {
    expect(findTypedInlineMath('$$x$')).toBeNull()
    expect(findTypedInlineMath('\\$x$')).toBeNull()
  })

  it('needs the closing dollar sign at the end', () => {
    expect(findTypedInlineMath('$x^2$ and more')).toBeNull()
  })
})

describe('findPastedInlineMath', () => {
  it('finds every formula in a text', () => {
    const matches = findPastedInlineMath('If $a=1$ and $b=2$ then done')
    expect(matches.map((match) => match.data.latex)).toEqual(['a=1', 'b=2'])
    expect(matches[0].index).toBe(3)
  })

  it('finds formulas written with \\( and \\)', () => {
    const matches = findPastedInlineMath('Solve \\( x^2 - 4 = 0 \\) now')
    expect(matches).toHaveLength(1)
    expect(matches[0].data.latex).toBe('x^2 - 4 = 0')
    expect(matches[0].text).toBe('\\( x^2 - 4 = 0 \\)')
  })

  it('returns them in the order of the text, even when the two styles are mixed', () => {
    const matches = findPastedInlineMath('\\(a\\) then $b$ then \\(c\\)')
    expect(matches.map((match) => match.data.latex)).toEqual(['a', 'b', 'c'])
  })

  it('does not treat prices as formulas', () => {
    expect(findPastedInlineMath('It costs $5 and then $10 more')).toEqual([])
    expect(findPastedInlineMath('Only $100$ dollars')).toEqual([])
  })

  it('finds nothing in a text without formulas', () => {
    expect(findPastedInlineMath('Just words')).toEqual([])
  })
})

describe('findTypedBlockMath', () => {
  it('finds a line that is only a $$ formula', () => {
    expect(findTypedBlockMath('$$x^2$$')).toEqual({
      index: 0,
      text: '$$x^2$$',
      data: { latex: 'x^2' },
    })
  })

  it('finds a line that is only a \\[ formula, with or without spaces', () => {
    expect(findTypedBlockMath('\\[ x=\\frac{18,000}{300} \\]')?.data.latex).toBe(
      'x=\\frac{18,000}{300}',
    )
    expect(findTypedBlockMath('\\[x\\]')?.data.latex).toBe('x')
  })

  it('ignores text around the formula and empty formulas', () => {
    expect(findTypedBlockMath('so $$x$$')).toBeNull()
    expect(findTypedBlockMath('$$x$$ done')).toBeNull()
    expect(findTypedBlockMath('$$$$')).toBeNull()
    expect(findTypedBlockMath('\\[  \\]')).toBeNull()
  })

  it('does not take a single-dollar formula', () => {
    expect(findTypedBlockMath('$x$')).toBeNull()
  })
})
