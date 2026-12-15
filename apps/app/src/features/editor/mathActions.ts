import type { Editor } from '@tiptap/react'

// Everything the math button can insert lives in this list. The math menu is built from it.

export type MathKind = 'inline' | 'block'

export type MathGroup = 'templates' | 'greek' | 'operators'

export type MathInsertion = {
  id: string
  group: MathGroup
  // The LaTeX that is inserted.
  latex: string
  // What the menu shows next to the name. Templates have none.
  glyph?: string
  // A template opens the formula dialog, so the user can fill it in.
  // A symbol is inserted right away.
  opensDialog: boolean
}

function template(id: string, latex: string): MathInsertion {
  return { id, group: 'templates', latex, opensDialog: true }
}

function symbol(id: string, group: MathGroup, latex: string, glyph: string): MathInsertion {
  return { id, group, latex, glyph, opensDialog: false }
}

export const MATH_INSERTIONS: MathInsertion[] = [
  template('fraction', '\\frac{a}{b}'),
  template('squareRoot', '\\sqrt{x}'),
  template('power', 'x^{2}'),
  template('subscript', 'x_{i}'),
  template('sum', '\\sum_{i=1}^{n} i'),
  template('integral', '\\int_{a}^{b} f(x)\\,dx'),
  template('limit', '\\lim_{x \\to 0} f(x)'),
  symbol('pi', 'greek', '\\pi', 'π'),
  symbol('alpha', 'greek', '\\alpha', 'α'),
  symbol('beta', 'greek', '\\beta', 'β'),
  symbol('gamma', 'greek', '\\gamma', 'γ'),
  symbol('delta', 'greek', '\\Delta', 'Δ'),
  symbol('theta', 'greek', '\\theta', 'θ'),
  symbol('lambda', 'greek', '\\lambda', 'λ'),
  symbol('mu', 'greek', '\\mu', 'μ'),
  symbol('sigma', 'greek', '\\Sigma', 'Σ'),
  symbol('omega', 'greek', '\\Omega', 'Ω'),
  symbol('lessOrEqual', 'operators', '\\leq', '≤'),
  symbol('greaterOrEqual', 'operators', '\\geq', '≥'),
  symbol('notEqual', 'operators', '\\neq', '≠'),
  symbol('approximately', 'operators', '\\approx', '≈'),
  symbol('plusMinus', 'operators', '\\pm', '±'),
  symbol('times', 'operators', '\\times', '×'),
  symbol('divide', 'operators', '\\div', '÷'),
  symbol('infinity', 'operators', '\\infty', '∞'),
  symbol('arrow', 'operators', '\\to', '→'),
]

export const MATH_GROUPS: MathGroup[] = ['templates', 'greek', 'operators']

export function insertMath(editor: Editor, kind: MathKind, latex: string): void {
  const chain = editor.chain().focus()
  if (kind === 'block') chain.insertBlockMath({ latex }).run()
  else chain.insertInlineMath({ latex }).run()
}
