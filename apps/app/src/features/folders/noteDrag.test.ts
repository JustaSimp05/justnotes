import { describe, expect, it } from 'vitest'
import { NOTE_DRAG_TYPE, getDraggedNoteId, isNoteDrag, setDraggedNote } from './noteDrag'

function fakeDataTransfer(initial: Record<string, string> = {}): DataTransfer {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    get types() {
      return Array.from(data.keys())
    },
    effectAllowed: 'uninitialized',
    setData(type: string, value: string) {
      data.set(type, value)
    },
    getData(type: string) {
      return data.get(type) ?? ''
    },
  } as unknown as DataTransfer
}

describe('noteDrag', () => {
  it('stores the note id under the note type and allows moving', () => {
    const transfer = fakeDataTransfer()
    setDraggedNote(transfer, 'note-1')
    expect(transfer.getData(NOTE_DRAG_TYPE)).toBe('note-1')
    expect(transfer.effectAllowed).toBe('move')
  })

  it('recognizes a note drag', () => {
    const transfer = fakeDataTransfer()
    setDraggedNote(transfer, 'note-1')
    expect(isNoteDrag(transfer)).toBe(true)
  })

  it('ignores other drags and missing data', () => {
    expect(isNoteDrag(fakeDataTransfer({ 'text/plain': 'hello' }))).toBe(false)
    expect(isNoteDrag(null)).toBe(false)
  })

  it('reads the dragged note id', () => {
    const transfer = fakeDataTransfer({ [NOTE_DRAG_TYPE]: 'note-7' })
    expect(getDraggedNoteId(transfer)).toBe('note-7')
  })

  it('returns null when there is no note id', () => {
    expect(getDraggedNoteId(null)).toBeNull()
    expect(getDraggedNoteId(fakeDataTransfer())).toBeNull()
  })
})
