import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { contentToPlainText } from './content'
import { RichTextEditor } from './RichTextEditor'

const labels = toolbarLabels.find

async function setup(text: string) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  render(
    <RichTextEditor
      content={text}
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  await user.click(screen.getByRole('button', { name: labels.button }))
  const written = () => contentToPlainText(onChange.mock.lastCall?.[0] as string)
  return { user, onChange, written }
}

const box = () => screen.getByLabelText(labels.query)

describe('looking for words inside a note', () => {
  it('counts the matches, whatever the capitals and accents, and goes around them', async () => {
    const { user, onChange } = await setup('Camión, camion and CAMIÓN')
    await user.type(box(), 'camion')
    expect(screen.getByRole('status')).toHaveTextContent(labels.count(1, 3))
    await user.click(screen.getByRole('button', { name: labels.previous }))
    expect(screen.getByRole('status')).toHaveTextContent(labels.count(3, 3))
    await user.type(box(), '{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent(labels.count(1, 3))
    expect(document.querySelectorAll('.find-match')).toHaveLength(3)
    // Looking never changes the note.
    expect(onChange).not.toHaveBeenCalled()
  })

  it('replaces one and goes to the next, also when the new word contains the old one', async () => {
    const { user, written } = await setup('cat cat')
    await user.type(box(), 'cat')
    await user.type(screen.getByLabelText(labels.replacement), 'cats')
    await user.click(screen.getByRole('button', { name: labels.replace }))
    expect(written()).toBe('cats cat')
    await user.click(screen.getByRole('button', { name: labels.replace }))
    expect(written()).toBe('cats cats')
  })

  it('replaces all of them at once', async () => {
    const { user, written } = await setup('one two one')
    await user.type(box(), 'one')
    await user.type(screen.getByLabelText(labels.replacement), 'three')
    await user.click(screen.getByRole('button', { name: labels.replaceAll }))
    expect(written()).toBe('three two three')
    expect(screen.getByRole('status')).toHaveTextContent(labels.none)
  })

  it('takes the marks away when it is closed with Escape', async () => {
    const { user } = await setup('word')
    await user.type(box(), 'word{Escape}')
    await waitFor(() => expect(document.querySelector('.find-match')).toBeNull())
    expect(screen.queryByLabelText(labels.query)).not.toBeInTheDocument()
  })
})
