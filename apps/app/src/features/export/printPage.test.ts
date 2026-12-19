import { afterEach, describe, expect, it, vi } from 'vitest'
import { printHtml } from './printPage'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('printHtml', () => {
  it('puts the page in a hidden frame with the language, the light theme and the app styles', async () => {
    const style = document.createElement('style')
    style.textContent = '.marker { color: red }'
    document.head.append(style)
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    let seen: Document | null = null
    vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockImplementation(function (
      this: HTMLIFrameElement,
    ) {
      seen = this.contentDocument
      return { focus: () => {}, print, addEventListener: () => {} } as unknown as Window
    })

    await printHtml('<p id="x">Hello</p>', { title: 'My note', lang: 'es', dir: 'ltr' })

    const doc = seen as unknown as Document
    expect(doc.documentElement.lang).toBe('es')
    expect(doc.documentElement.getAttribute('data-theme')).toBe('light')
    expect(doc.title).toBe('My note')
    expect(doc.querySelector('.rich-text.print-note #x')).toHaveTextContent('Hello')
    expect(doc.head.textContent).toContain('.marker')
    expect(print).toHaveBeenCalledTimes(1)
    style.remove()
  })

  it('takes the frame away when printing cannot start', async () => {
    vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue(null)
    await expect(printHtml('<p>x</p>', { title: '', lang: 'en', dir: 'ltr' })).rejects.toThrow()
    expect(document.querySelector('iframe')).toBeNull()
  })
})
