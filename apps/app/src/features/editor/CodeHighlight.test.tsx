import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { serializeContent } from './content'
import { RichTextEditor } from './RichTextEditor'

const labels = toolbarLabels.codeLanguage

const withCode = (language: string | null, code: string) =>
  serializeContent({
    type: 'doc',
    content: [{ type: 'codeBlock', attrs: { language }, content: [{ type: 'text', text: code }] }],
  })

function setup(content: string) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  render(
    <RichTextEditor
      content={content}
      onChange={onChange}
      label="Content"
      toolbarLabels={toolbarLabels}
      mathLabels={mathLabels}
    />,
  )
  return { user, onChange }
}

const keyword = () => document.querySelector('pre .hljs-keyword')

describe('the colors of a block of code', () => {
  it('colors the words of the chosen language without changing the note', async () => {
    const { onChange } = setup(withCode('javascript', 'const a = 1'))
    await waitFor(() => expect(keyword()).toHaveTextContent('const'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('lets the language be chosen, and takes the colors off with plain text', async () => {
    const { user, onChange } = setup(withCode(null, 'const a = 1'))
    await user.click(await screen.findByText(/const/))

    await user.selectOptions(await screen.findByLabelText(labels.label), 'plaintext')

    await waitFor(() => expect(keyword()).toBeNull())
    const saved = JSON.parse(onChange.mock.lastCall?.[0] as string)
    expect(saved.content[0].attrs.language).toBe('plaintext')
    expect(saved.content[0].content[0].text).toBe('const a = 1')
  })

  it('keeps a language it does not list', async () => {
    const { user } = setup(withCode('mermaid', 'graph TD'))
    await user.click(await screen.findByText(/graph/))
    expect(await screen.findByLabelText(labels.label)).toHaveValue('mermaid')
  })
})
