// The text as paragraphs of the editor, one for each line. Built as nodes, not as HTML, so nothing
// that was read can turn into anything but text.
export function textToParagraphs(text: string) {
  return text.split(/\r?\n/).map((line) => ({
    type: 'paragraph',
    content: line.trim() === '' ? [] : [{ type: 'text', text: line.trimEnd() }],
  }))
}
