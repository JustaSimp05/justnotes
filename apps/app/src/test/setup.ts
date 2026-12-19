import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// A test that waits for something on the screen (findBy, waitFor) gives up after this long. The
// default, one second, is too short when many test files run at once on a slow machine (the CI),
// and made some tests fail now and then. A test that should fail still fails, a little later.
configure({ asyncUtilTimeout: 4000 })

// jsdom does not implement the modal methods of <dialog> in every version,
// so minimal versions are added only when they are missing.
if (typeof HTMLDialogElement !== 'undefined') {
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '')
    }
  }
  if (typeof HTMLDialogElement.prototype.close !== 'function') {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
}

// ProseMirror (the engine of the rich text editor) measures the page with APIs
// that jsdom does not implement. These empty versions are enough for tests.
if (typeof Range !== 'undefined') {
  if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  }
  if (typeof Range.prototype.getBoundingClientRect !== 'function') {
    Range.prototype.getBoundingClientRect = () => new DOMRect()
  }
}
if (typeof Element !== 'undefined' && typeof Element.prototype.getClientRects !== 'function') {
  Element.prototype.getClientRects = () => [] as unknown as DOMRectList
}
if (typeof document.elementFromPoint !== 'function') {
  document.elementFromPoint = () => null
}

// The tests never talk to a real service of accounts, whatever the .env of this computer says.
vi.stubEnv('VITE_SUPABASE_URL', '')
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')

afterEach(() => {
  cleanup()
  // The tabs of one test must not open in the next one.
  window.localStorage.removeItem('justnotes.tabs')
})
