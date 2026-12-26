import { describe, expect, it } from 'vitest'
import { serializeContent } from '../editor/content'
import { noteToShareText } from './shareText'

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const item = (type: string, text: string, attrs?: Record<string, unknown>) => ({
  type,
  attrs,
  content: [paragraph(text)],
})

describe('noteToShareText', () => {
  it('writes the title and keeps lists readable', () => {
    const content = serializeContent({
      type: 'doc',
      content: [
        paragraph('Buy:'),
        { type: 'bulletList', content: [item('listItem', 'milk'), item('listItem', 'bread')] },
        { type: 'orderedList', content: [item('listItem', 'first')] },
        { type: 'taskList', content: [item('taskItem', 'done', { checked: true })] },
      ],
    })
    expect(noteToShareText({ title: ' List ', content })).toBe(
      'List\n\nBuy:\n• milk\n• bread\n1. first\n☑ done',
    )
  })

  it('is empty for an empty note', () => {
    expect(noteToShareText({ title: '', content: '' })).toBe('')
  })
})
