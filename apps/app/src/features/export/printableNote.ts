import { Editor } from '@tiptap/react'
import katex from 'katex'
import { parseContent } from '../editor/content'
import { createContentExtensions } from '../editor/contentExtensions'

// Turns a note into the page that is printed (or saved as a PDF). It reads the note; nothing is
// changed. The text, the lists and the tables are written by the same extensions as the editor,
// so the page has the same look as the note. Formulas are drawn here, and the pictures are put
// inside the page, so it is complete by itself and does not depend on the database.

// Gives the file of a picture, or null when it is not there any more.
export type PictureLoader = (imageId: string) => Promise<Blob | null>

// For an editor that is never on the screen.
export const NO_LABELS = {
  alt: '',
  missing: '',
  button: '',
  notImage: '',
  failed: '',
  size: '',
  resizeHandle: '',
  caption: '',
  captionPlaceholder: '',
  open: '',
  options: '',
  viewClose: '',
  viewZoomIn: '',
  viewZoomOut: '',
  viewReset: '',
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function drawFormulas(container: HTMLElement): void {
  for (const node of container.querySelectorAll<HTMLElement>('[data-type="inline-math"]')) {
    node.innerHTML = katex.renderToString(node.getAttribute('data-latex') ?? '', {
      throwOnError: false,
      displayMode: false,
    })
  }
  for (const node of container.querySelectorAll<HTMLElement>('[data-type="block-math"]')) {
    node.innerHTML = katex.renderToString(node.getAttribute('data-latex') ?? '', {
      throwOnError: false,
      displayMode: true,
    })
  }
}

async function placePictures(container: HTMLElement, loadPicture: PictureLoader): Promise<void> {
  for (const image of container.querySelectorAll<HTMLImageElement>('img[data-image-id]')) {
    const blob = await loadPicture(image.getAttribute('data-image-id') ?? '')
    const caption = image.getAttribute('data-caption') ?? ''
    const figure = container.ownerDocument.createElement('figure')
    figure.className = 'print-picture'
    if (blob === null) {
      // A picture that is gone leaves only its caption.
      if (caption === '') {
        image.remove()
        continue
      }
    } else {
      image.src = await readAsDataUrl(blob)
      image.alt = caption
      const width = Number(image.getAttribute('data-width'))
      if (Number.isFinite(width) && width > 0) image.style.width = `${width}%`
      figure.append(image.cloneNode())
    }
    if (caption !== '') {
      const text = container.ownerDocument.createElement('figcaption')
      text.textContent = caption
      figure.append(text)
    }
    image.replaceWith(figure)
  }
}

export async function noteToPrintableHtml(
  note: { title: string; content: string },
  loadPicture: PictureLoader,
): Promise<string> {
  const editor = new Editor({
    extensions: createContentExtensions({ imageLabels: NO_LABELS }),
    content: parseContent(note.content),
    editable: false,
  })
  const container = document.createElement('div')
  try {
    container.innerHTML = editor.getHTML()
  } finally {
    editor.destroy()
  }
  drawFormulas(container)
  await placePictures(container, loadPicture)
  if (note.title.trim() !== '') {
    const title = document.createElement('h1')
    title.className = 'print-title'
    title.textContent = note.title.trim()
    container.prepend(title)
  }
  return container.innerHTML
}
