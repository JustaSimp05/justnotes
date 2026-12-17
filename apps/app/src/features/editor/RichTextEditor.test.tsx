import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { serializeContent } from './content'
import { RichTextEditor } from './RichTextEditor'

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
  return { onChange }
}

function text(value: string) {
  return [{ type: 'text', text: value }]
}

describe('RichTextEditor', () => {
  it('shows headings', () => {
    renderEditor(
      serializeContent({
        type: 'doc',
        content: [{ type: 'heading', attrs: { level: 2 }, content: text('Shopping') }],
      }),
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Shopping' })).toBeInTheDocument()
  })

  it('shows bullet and numbered lists', () => {
    const item = (value: string) => ({
      type: 'listItem',
      content: [{ type: 'paragraph', content: text(value) }],
    })
    renderEditor(
      serializeContent({
        type: 'doc',
        content: [
          { type: 'bulletList', content: [item('Milk'), item('Eggs')] },
          { type: 'orderedList', content: [item('First')] },
        ],
      }),
    )
    expect(screen.getAllByRole('list')).toHaveLength(2)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('shows a checklist with its checked state', () => {
    const task = (value: string, checked: boolean) => ({
      type: 'taskItem',
      attrs: { checked },
      content: [{ type: 'paragraph', content: text(value) }],
    })
    renderEditor(
      serializeContent({
        type: 'doc',
        content: [{ type: 'taskList', content: [task('Done', true), task('Pending', false)] }],
      }),
    )
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    expect(boxes[0]).toBeChecked()
    expect(boxes[1]).not.toBeChecked()
  })

  it('reports the change when a checklist item is checked', async () => {
    const user = userEvent.setup()
    const { onChange } = renderEditor(
      serializeContent({
        type: 'doc',
        content: [
          {
            type: 'taskList',
            content: [
              {
                type: 'taskItem',
                attrs: { checked: false },
                content: [{ type: 'paragraph', content: text('Pending') }],
              },
            ],
          },
        ],
      }),
    )
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(onChange).toHaveBeenCalled()
    expect(onChange.mock.lastCall?.[0]).toContain('"checked":true')
  })

  it('still opens old plain text notes as paragraphs', () => {
    renderEditor('one\ntwo')
    expect(screen.getByLabelText('Content')).toHaveTextContent('onetwo')
    expect(screen.getByLabelText('Content').querySelectorAll('p')).toHaveLength(2)
  })
})

describe('RichTextEditor with changes that come from outside', () => {
  function paragraph(value: string) {
    return serializeContent({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }],
    })
  }

  function mount(content: string) {
    const onChange = vi.fn()
    const view = render(
      <RichTextEditor
        content={content}
        onChange={onChange}
        label="Content"
        toolbarLabels={toolbarLabels}
        mathLabels={mathLabels}
      />,
    )
    const again = (next: string) =>
      view.rerender(
        <RichTextEditor
          content={next}
          onChange={onChange}
          label="Content"
          toolbarLabels={toolbarLabels}
          mathLabels={mathLabels}
        />,
      )
    return { onChange, again }
  }

  it('shows a new content that came from another place, without writing it back', async () => {
    const { onChange, again } = mount(paragraph('Old text'))
    expect(screen.getByLabelText('Content')).toHaveTextContent('Old text')

    again(paragraph('Written on the phone'))

    await waitFor(() =>
      expect(screen.getByLabelText('Content')).toHaveTextContent('Written on the phone'),
    )
    expect(screen.getByLabelText('Content')).not.toHaveTextContent('Old text')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not erase what was typed when a late copy of it arrives', async () => {
    const user = userEvent.setup()
    const { onChange, again } = mount(paragraph(''))
    await user.type(screen.getByLabelText('Content'), 'abc')
    const written = onChange.mock.calls.map((call) => call[0] as string)
    expect(written.length).toBeGreaterThanOrEqual(3)

    // The note arrives one step behind the editor, as it does while somebody types.
    again(written[0] ?? '')
    again(written[1] ?? '')

    expect(screen.getByLabelText('Content')).toHaveTextContent('abc')
  })

  it('shows a picture that arrives in the content', async () => {
    const { again } = mount(paragraph('Only text'))
    again(
      serializeContent({
        type: 'doc',
        content: [{ type: 'image', attrs: { imageId: 'not-here', width: null, caption: '' } }],
      }),
    )
    expect(
      await screen.findByRole('img', { name: toolbarLabels.image.missing }),
    ).toBeInTheDocument()
  })
})
