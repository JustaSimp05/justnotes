import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { openUrl } from '@tauri-apps/plugin-opener'

// What a link in a note may open. The same kinds the link field accepts: nothing else (for
// example `javascript:`) may run from a note, whatever its text says.
const OPENABLE_SCHEMES = ['http:', 'https:', 'mailto:', 'tel:']

export function isOpenableLink(href: string): boolean {
  try {
    return OPENABLE_SCHEMES.includes(new URL(href).protocol)
  } catch {
    return false
  }
}

function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

function isWebAddress(href: string): boolean {
  const protocol = new URL(href).protocol
  return protocol === 'http:' || protocol === 'https:'
}

// Opens the link outside the note, never taking the note away from the user: in the system
// browser on the desktop app, in the phone browser on Android, and in a new tab on the web. An
// email opens the mail app and a phone number the dialer. Returns whether it was opened.
export function openLink(href: string): boolean {
  if (!isOpenableLink(href)) return false
  if (isDesktopApp()) {
    openUrl(href).catch((error: unknown) => {
      console.error('Could not open the link with the system', error)
      openInNewTab(href)
    })
    return true
  }
  if (Capacitor.isNativePlatform() && isWebAddress(href)) {
    Browser.open({ url: href }).catch((error: unknown) => {
      console.error('Could not open the link with the phone browser', error)
      openInNewTab(href)
    })
    return true
  }
  openInNewTab(href)
  return true
}

// The page it opens gets no access to the app.
function openInNewTab(href: string): void {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.target = '_blank'
  anchor.rel = 'noopener noreferrer'
  // Some browsers ignore the click of an anchor that is not in the page.
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
