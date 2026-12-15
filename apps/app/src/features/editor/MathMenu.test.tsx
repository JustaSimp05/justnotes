import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { contentToPlainText } from './content'
import { MATH_INSERTIONS } from './mathActions'
import { RichTextEditor } from './RichTextEditor'

function renderEditor() {
  const onChange = vi.fn()
  render(
    <RichTextEditor
      content=""
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  const editorElement = screen.getByLabelText('Content')
  const lastContent = () => String(onChange.mock.lastCall?.[0] ?? '')
  return { onChange, editorElement, lastContent }
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Math' }))
  return screen.getByRole('menu', { name: 'Math options' })
}

describe('math button', () => {
  it('is one single button that opens the menu with all the math options', async () => {
    const user = userEvent.setup()
    renderEditor()
    expect(screen.getAllByRole('button', { name: 'Math' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Math' })).toHaveAttribute('aria-expanded', 'false')

    const menu = await openMenu(user)
    expect(screen.getByRole('button', { name: 'Math' })).toHaveAttribute('aria-expanded', 'true')
    expect(menu).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Inline formula' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Block formula' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Templates' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Greek letters' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Operators' })).toBeInTheDocument()
  })

  it('closes the menu when the button is pressed again, and with Escape', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('button', { name: 'Math' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await openMenu(user)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('writes an inline formula from the menu', async () => {
    const user = userEvent.setup()
    const { editorElement, lastContent } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Inline formula' }))

    expect(await screen.findByRole('dialog', { name: 'Insert formula' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete formula' })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Formula (LaTeX)'), 'a+b')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(editorElement.querySelector('[data-type="inline-math"]')).toHaveAttribute(
      'data-latex',
      'a+b',
    )
    expect(contentToPlainText(lastContent())).toContain('$a+b$')
  })

  it('writes a block formula from the menu', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Block formula' }))
    await user.type(await screen.findByLabelText('Formula (LaTeX)'), 'x=1')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(editorElement.querySelector('[data-type="block-math"]')).toHaveAttribute(
      'data-latex',
      'x=1',
    )
  })

  it('does not insert anything when the dialog is cancelled', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Inline formula' }))
    await user.type(await screen.findByLabelText('Formula (LaTeX)'), 'a')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(editorElement.querySelectorAll('[data-latex]')).toHaveLength(0)
  })

  it('opens a template in the dialog so it can be filled in', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Templates' }))
    await user.click(await screen.findByRole('menuitem', { name: 'fraction' }))

    expect(await screen.findByLabelText('Formula (LaTeX)')).toHaveValue('\\frac{a}{b}')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(editorElement.querySelector('[data-type="inline-math"]')).toHaveAttribute(
      'data-latex',
      '\\frac{a}{b}',
    )
  })

  it('inserts a symbol right away', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Greek letters' }))
    await user.click(await screen.findByRole('menuitem', { name: /pi$/ }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(editorElement.querySelector('[data-type="inline-math"]')).toHaveAttribute(
      'data-latex',
      '\\pi',
    )
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('keeps the cursor in the text when a finger or the mouse opens the menu', async () => {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await user.click(editorElement)
    expect(editorElement).toHaveFocus()
    await openMenu(user)
    expect(editorElement).toHaveFocus()
    await user.click(screen.getByRole('menuitem', { name: 'Templates' }))
    expect(editorElement).toHaveFocus()
  })

  it('stays open when the phone keyboard changes the height of the window', async () => {
    const user = userEvent.setup()
    renderEditor()
    await openMenu(user)
    const height = window.innerHeight
    window.innerHeight = height - 300
    fireEvent.resize(window)
    window.innerHeight = height
    expect(screen.getByRole('menu', { name: 'Math options' })).toBeInTheDocument()
  })

  it('moves the focus into the menu when the keyboard opens it', async () => {
    const user = userEvent.setup()
    renderEditor()
    screen.getByRole('button', { name: 'Math' }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('menuitem', { name: 'Inline formula' })).toHaveFocus()
  })

  it('has a name for every template and symbol', () => {
    for (const item of MATH_INSERTIONS) {
      expect(mathLabels.menu.items[item.id]).toBeTruthy()
    }
  })
})

describe('formula preview', () => {
  async function openInlineDialog() {
    const user = userEvent.setup()
    const { editorElement } = renderEditor()
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Inline formula' }))
    const field = await screen.findByLabelText('Formula (LaTeX)')
    const preview = () => screen.getByRole('group', { name: 'Preview' })
    return { user, editorElement, field, preview }
  }

  it('says what to do while the field is empty', async () => {
    const { preview } = await openInlineDialog()
    expect(preview()).toHaveTextContent('Type the formula to see it here')
  })

  it('draws the formula while it is typed', async () => {
    const { user, field, preview } = await openInlineDialog()
    await user.type(field, 'x^2')
    expect(preview().querySelector('.katex')).not.toBeNull()
    expect(preview()).not.toHaveTextContent('not valid')
  })

  it('warns when the formula is not valid, and the user can still fix it', async () => {
    const { user, field, preview } = await openInlineDialog()
    // In user-event a literal { is written {{.
    await user.type(field, '\\frac{{1')
    expect(preview()).toHaveTextContent('The formula is not valid yet')
    expect(preview().querySelector('.katex')).toBeNull()
    await user.type(field, '}{{2}')
    expect(preview().querySelector('.katex')).not.toBeNull()
  })

  it('also shows the formula when an existing one is edited', async () => {
    const user = userEvent.setup()
    render(
      <RichTextEditor
        content={JSON.stringify({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'inlineMath', attrs: { latex: 'y^3' } }],
            },
          ],
        })}
        onChange={vi.fn()}
        label="Content"
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
      />,
    )
    await user.click(screen.getByLabelText('Content').querySelector('[data-type="inline-math"]')!)
    await screen.findByLabelText('Formula (LaTeX)')
    expect(screen.getByRole('group', { name: 'Preview' }).querySelector('.katex')).not.toBeNull()
  })
})
