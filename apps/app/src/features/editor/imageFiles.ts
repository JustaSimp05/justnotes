// The pictures in what the user pastes or drops. Browsers and phones hand them over in
// different ways: as files, or only as items of the clipboard.
export function imageFilesOf(data: DataTransfer | null): File[] {
  if (!data) return []
  const files = Array.from(data.files ?? []).filter((file) => file.type.startsWith('image/'))
  if (files.length > 0) return files
  return Array.from(data.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null)
}

// Pictures are pasted only when there is no text with them. Copying from a spreadsheet or a
// page often brings a picture of what was copied next to its text, and the text is what the
// user wants then, so pasting text keeps working as it always did.
export function shouldPasteImages(data: DataTransfer | null): boolean {
  if (!data) return false
  if (data.getData('text/plain').trim() !== '') return false
  return imageFilesOf(data).length > 0
}
