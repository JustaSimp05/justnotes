import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { contentToPlainText, serializeContent } from './content'
import { RichTextEditor } from './RichTextEditor'

function storedWithFormula(latex: string) {
  return serializeContent({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Area: ' },
          { type: 'inlineMath', attrs: { latex } },
        ],
      },
    ],
  })
}

function renderEditor(content: string) {
  const onChange = vi.fn()
  render(
    <RichTextEditor
      content={content}
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  const editorElement = screen.getByLabelText('Content')
  const formula = () => editorElement.querySelector('[data-type="inline-math"]')
  return { onChange, editorElement, formula }
}

describe('inline math', () => {
  it('draws a stored formula with KaTeX', () => {
    const { formula } = renderEditor(storedWithFormula('x^2'))
    expect(formula()?.querySelector('.katex')).not.toBeNull()
    expect(formula()).toHaveAttribute('data-latex', 'x^2')
  })

  it('shows the source text when the formula is not valid', () => {
    const { formula } = renderEditor(storedWithFormula('\\frac{1'))
    expect(formula()).toHaveClass('inline-math-error')
    expect(formula()).toHaveTextContent('\\frac{1')
  })

  it('opens the edit window with the formula when it is clicked', async () => {
    const user = userEvent.setup()
    const { formula } = renderEditor(storedWithFormula('x^2'))
    await user.click(formula()!)
    expect(await screen.findByLabelText('Formula (LaTeX)')).toHaveValue('x^2')
  })

  it('saves the edited formula and reports the change', async () => {
    const user = userEvent.setup()
    const { formula, onChange } = renderEditor(storedWithFormula('x^2'))
    await user.click(formula()!)
    const field = await screen.findByLabelText('Formula (LaTeX)')
    await user.clear(field)
    await user.type(field, 'y^3')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(formula()).toHaveAttribute('data-latex', 'y^3')
    expect(screen.queryByLabelText('Formula (LaTeX)')).toBeNull()
    expect(contentToPlainText(onChange.mock.lastCall?.[0] ?? '')).toBe('Area: $y^3$')
  })

  it('does not allow saving an empty formula', async () => {
    const user = userEvent.setup()
    const { formula } = renderEditor(storedWithFormula('x^2'))
    await user.click(formula()!)
    await user.clear(await screen.findByLabelText('Formula (LaTeX)'))
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('deletes the formula from the edit window', async () => {
    const user = userEvent.setup()
    const { formula, onChange } = renderEditor(storedWithFormula('x^2'))
    await user.click(formula()!)
    await user.click(await screen.findByRole('button', { name: 'Delete formula' }))
    expect(formula()).toBeNull()
    expect(contentToPlainText(onChange.mock.lastCall?.[0] ?? '')).toBe('Area: ')
  })

  it('keeps the formula when the edit window is cancelled', async () => {
    const user = userEvent.setup()
    const { formula, onChange } = renderEditor(storedWithFormula('x^2'))
    await user.click(formula()!)
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(formula()).toHaveAttribute('data-latex', 'x^2')
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('typing and pasting formulas', () => {
  it('turns $x^2$ into a formula when the closing dollar sign is typed', async () => {
    const user = userEvent.setup()
    const { editorElement, formula, onChange } = renderEditor('')
    await user.click(editorElement)
    await user.keyboard('Area $x^2$')
    expect(formula()).toHaveAttribute('data-latex', 'x^2')
    expect(contentToPlainText(onChange.mock.lastCall?.[0] ?? '')).toBe('Area $x^2$')
  })

  it('does not turn prices into formulas', async () => {
    const user = userEvent.setup()
    const { editorElement, formula } = renderEditor('')
    await user.click(editorElement)
    await user.keyboard('from $5 to $10')
    expect(formula()).toBeNull()
    expect(editorElement).toHaveTextContent('from $5 to $10')
  })

  it('turns pasted text with formulas into formulas', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    await user.paste('If $a=1$ and \\(b=2\\) then done')
    const latex = [...editorElement.querySelectorAll('[data-type="inline-math"]')].map((node) =>
      node.getAttribute('data-latex'),
    )
    expect(latex).toEqual(['a=1', 'b=2'])
  })
})

function storedWithBlock(latex: string) {
  return serializeContent({
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Solve:' }] },
      { type: 'blockMath', attrs: { latex } },
    ],
  })
}

describe('block math', () => {
  function blockOf(editorElement: HTMLElement) {
    return editorElement.querySelector('[data-type="block-math"]')
  }

  it('draws a stored block formula in display mode', () => {
    const { editorElement } = renderEditor(storedWithBlock('\\frac{18000}{300}'))
    expect(blockOf(editorElement)?.querySelector('.katex-display')).not.toBeNull()
  })

  it('turns a line typed as $$x^2$$ into a block formula', async () => {
    const user = userEvent.setup()
    const { editorElement, onChange } = renderEditor('')
    await user.click(editorElement)
    await user.keyboard('$$x^2$$')
    expect(blockOf(editorElement)).toHaveAttribute('data-latex', 'x^2')
    expect(contentToPlainText(onChange.mock.lastCall?.[0] ?? '')).toBe('$$x^2$$\n')
  })

  it('turns a line typed as \\[x\\] into a block formula', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    // In user-event, [ must be doubled to type a literal bracket.
    await user.keyboard('\\[[x=1\\]')
    expect(blockOf(editorElement)).toHaveAttribute('data-latex', 'x=1')
  })

  it('keeps a single-dollar formula inline', async () => {
    const user = userEvent.setup()
    const { editorElement, formula } = renderEditor('')
    await user.click(editorElement)
    await user.keyboard('$x$')
    expect(formula()).toHaveAttribute('data-latex', 'x')
    expect(blockOf(editorElement)).toBeNull()
  })

  it('edits a block formula in the same window', async () => {
    const user = userEvent.setup()
    const { editorElement, onChange } = renderEditor(storedWithBlock('x=1'))
    await user.click(blockOf(editorElement)!)
    const field = await screen.findByLabelText('Formula (LaTeX)')
    expect(field).toHaveValue('x=1')
    await user.clear(field)
    await user.type(field, 'x=2')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(blockOf(editorElement)).toHaveAttribute('data-latex', 'x=2')
    expect(contentToPlainText(onChange.mock.lastCall?.[0] ?? '')).toBe('Solve:\n$$x=2$$\n')
  })

  it('deletes a block formula from the edit window', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor(storedWithBlock('x=1'))
    await user.click(blockOf(editorElement)!)
    await user.click(await screen.findByRole('button', { name: 'Delete formula' }))
    expect(blockOf(editorElement)).toBeNull()
  })
})

describe('pasting formulas', () => {
  function pasteIn(editorElement: HTMLElement, data: { text?: string; html?: string }) {
    fireEvent.paste(editorElement, {
      clipboardData: {
        getData: (type: string) => {
          if (type === 'text/html') return data.html ?? ''
          if (type === 'text/plain') return data.text ?? ''
          return ''
        },
        types: [data.html ? 'text/html' : 'text/plain'],
        files: [],
        items: [],
      },
    })
  }

  it('turns the text of an AI chat into block formulas', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    await user.paste('Solve:\n\\[ x=\\frac{18,000}{300} \\]\n\\[ \\boxed{x=60} \\]')
    const blocks = [...editorElement.querySelectorAll('[data-type="block-math"]')]
    expect(blocks.map((block) => block.getAttribute('data-latex'))).toEqual([
      'x=\\frac{18,000}{300}',
      '\\boxed{x=60}',
    ])
    expect(editorElement).toHaveTextContent('Solve:')
  })

  it('turns pasted text with inline formulas into inline formulas', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    await user.paste('If $a=1$ and \\(b=2\\) then done')
    const formulas = [...editorElement.querySelectorAll('[data-type="inline-math"]')]
    expect(formulas.map((node) => node.getAttribute('data-latex'))).toEqual(['a=1', 'b=2'])
    expect(editorElement.querySelectorAll('p')).toHaveLength(1)
  })

  it('pastes text without formulas in the usual way', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    await user.paste('line one\nline two costs $5 and $10')
    expect(editorElement.querySelectorAll('[data-latex]')).toHaveLength(0)
    expect(editorElement).toHaveTextContent('line one')
    expect(editorElement).toHaveTextContent('line two costs $5 and $10')
  })

  it('turns the HTML of an AI chat answer, with formulas written as text, into formulas', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    const formulas = [
      '\\frac{18,000}{300}',
      '\\frac{18,000\\div100}{300\\div100}',
      '=\\frac{180}{3}',
      '180\\div3=60',
      '60\\times300=18,000',
      '18,000=18,000\\ ✓',
      '\\boxed{60}',
    ]
    const line = (latex: string) => '<p>\\[ ' + latex + ' \\]</p>'
    const html =
      '<h3>División: 18,000 ÷ 300</h3>' +
      '<p><strong>1. Escribir la división:</strong></p>' +
      line(formulas[0]) +
      '<p><strong>2. Eliminar los ceros comunes:</strong></p>' +
      '<p>Dividimos ambos números entre 100:</p>' +
      line(formulas[1]) +
      line(formulas[2]) +
      '<p><strong>3. Realizar la división:</strong></p>' +
      line(formulas[3]) +
      '<p><strong>4. Comprobación:</strong></p>' +
      line(formulas[4]) +
      line(formulas[5]) +
      '<p><strong>Respuesta final:</strong></p>' +
      line(formulas[6])
    pasteIn(editorElement, { html, text: 'plain version' })
    const pasted = [...editorElement.querySelectorAll('[data-type="block-math"]')].map((block) =>
      block.getAttribute('data-latex'),
    )
    expect(pasted).toEqual(formulas)
    expect(editorElement).not.toHaveTextContent('\\[')
    expect(screen.getByRole('heading', { name: 'División: 18,000 ÷ 300' })).toBeInTheDocument()
    // No empty paragraphs are left around the formulas.
    const emptyParagraphs = [...editorElement.querySelectorAll('p')].filter(
      (p) => (p.textContent ?? '').trim() === '' && !p.closest('[data-type]'),
    )
    expect(emptyParagraphs.length).toBeLessThanOrEqual(1)
  })

  it('turns a copied page with KaTeX formulas into formulas', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor('')
    await user.click(editorElement)
    const katex = (latex: string) =>
      '<span class="katex"><span class="katex-mathml"><math><semantics><mrow></mrow><annotation encoding="application/x-tex">' +
      latex +
      '</annotation></semantics></math></span><span class="katex-html">x=18,000300</span></span>'
    pasteIn(editorElement, {
      html:
        '<p>Then ' +
        katex('x^2') +
        ' holds:</p><p><span class="katex-display">' +
        katex('x=\\frac{a}{b}') +
        '</span></p>',
      text: 'garbled text',
    })
    expect(editorElement.querySelector('[data-type="inline-math"]')).toHaveAttribute(
      'data-latex',
      'x^2',
    )
    expect(editorElement.querySelector('[data-type="block-math"]')).toHaveAttribute(
      'data-latex',
      'x=\\frac{a}{b}',
    )
    expect(editorElement).not.toHaveTextContent('x=18,000300')
  })
})
