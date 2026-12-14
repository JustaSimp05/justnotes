// Shared by the note list (where a drag starts) and the folder rail (where it ends).
export const NOTE_DRAG_TYPE = 'application/x-justnotes-note'

export function setDraggedNote(dataTransfer: DataTransfer, noteId: string): void {
  dataTransfer.setData(NOTE_DRAG_TYPE, noteId)
  dataTransfer.effectAllowed = 'move'
}

// While dragging, browsers only let us see the types, not the data.
export function isNoteDrag(dataTransfer: DataTransfer | null): boolean {
  return dataTransfer !== null && Array.from(dataTransfer.types).includes(NOTE_DRAG_TYPE)
}

export function getDraggedNoteId(dataTransfer: DataTransfer | null): string | null {
  if (dataTransfer === null) return null
  const noteId = dataTransfer.getData(NOTE_DRAG_TYPE)
  return noteId === '' ? null : noteId
}
