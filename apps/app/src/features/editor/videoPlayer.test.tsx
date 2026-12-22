import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { mathLabels, toolbarLabels } from '../../test/toolbarLabels'
import { RichTextEditor } from './RichTextEditor'

const labels = toolbarLabels.video
const link = 'https://youtu.be/dQw4w9WgXcQ'

function setup(content: string) {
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
  return { onChange, ...view }
}

describe('the player of a YouTube link', () => {
  it('loads the video only when it is asked for, and never changes the note', async () => {
    const { onChange, container } = setup(`Watch ${link}`)
    const play = await screen.findByRole('button', { name: `▶ ${labels.play}` })
    expect(container.querySelector('iframe')).toBeNull()

    await userEvent.setup().click(play)

    expect(container.querySelector('iframe')?.getAttribute('src')).toContain(
      'youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
    expect(screen.getByRole('button', { name: labels.open })).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows one player for a video written twice in a line, and none for other links', () => {
    setup(`${link} ${link} https://example.com/page`)
    expect(screen.getAllByRole('button', { name: `▶ ${labels.play}` })).toHaveLength(1)
  })
})
