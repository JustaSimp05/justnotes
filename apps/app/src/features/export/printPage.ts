// Prints a page of html with the print window of the system, where the user can save it as a PDF.
// The page goes into a hidden frame with the styles of the app, so it is printed alone (the
// buttons and lists of the app do not come with it) and always in the light colors, whatever the
// theme of the app is.

// The frame is taken away this long after the print window was opened, if it was not closed
// before. Some systems do not say when printing ends.
const REMOVE_AFTER_MS = 5 * 60_000

const PRINT_STYLES = `
@page { margin: 18mm 16mm; }
html, body { background: #ffffff !important; color: #000000; }
body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.print-note { max-width: none; }
.print-note .print-title { margin: 0 0 0.8em; font-size: 1.9em; font-weight: 700; }
.print-note table { max-width: 100%; }
.print-note tr, .print-note figure, .print-note pre, .print-note blockquote { break-inside: avoid; }
.print-note h1, .print-note h2, .print-note h3 { break-after: avoid; }
.print-note figure { margin: 0.8em 0; }
.print-note figure img { display: block; max-width: 100%; height: auto; }
.print-note figcaption { margin-top: 0.3em; font-size: 0.85em; color: #57534e; text-align: center; }
`

function copyStyles(from: Document, into: Document): Promise<void>[] {
  const waits: Promise<void>[] = []
  for (const node of from.querySelectorAll('link[rel="stylesheet"], style')) {
    const copy = node.cloneNode(true) as HTMLElement
    if (copy instanceof HTMLLinkElement) {
      waits.push(
        new Promise((resolve) => {
          copy.addEventListener('load', () => resolve())
          copy.addEventListener('error', () => resolve())
        }),
      )
    }
    into.head.append(copy)
  }
  return waits
}

export type PrintOptions = {
  // The title of the page; the print window proposes it as the name of the file.
  title: string
  // The language and direction of the text, so it is printed from the right side.
  lang: string
  dir: string
}

export async function printHtml(html: string, options: PrintOptions): Promise<void> {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText =
    'position: fixed; inset-inline-start: -10000px; top: 0; width: 800px; height: 600px; border: 0;'
  document.body.append(frame)
  const doc = frame.contentDocument
  const view = frame.contentWindow
  if (doc === null || view === null) {
    frame.remove()
    throw new Error('The print frame could not be opened')
  }
  const remove = () => frame.remove()
  try {
    doc.documentElement.lang = options.lang
    doc.documentElement.dir = options.dir
    // The light colors of the app, whatever the theme of the app is.
    doc.documentElement.setAttribute('data-theme', 'light')
    doc.title = options.title
    const loading = copyStyles(document, doc)
    const printStyles = doc.createElement('style')
    printStyles.textContent = PRINT_STYLES
    doc.head.append(printStyles)
    const page = doc.createElement('div')
    page.className = 'rich-text print-note'
    page.innerHTML = html
    doc.body.append(page)
    await Promise.all(loading)
    await doc.fonts?.ready
    view.addEventListener('afterprint', remove, { once: true })
    setTimeout(remove, REMOVE_AFTER_MS)
    view.focus()
    view.print()
  } catch (error) {
    remove()
    throw error
  }
}
