import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isOpenableLink, openLink } from './openLink'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isOpenableLink', () => {
  it.each([
    'https://example.com',
    'http://example.com/path?x=1#top',
    'mailto:someone@example.com',
    'tel:+34600111222',
    'HTTPS://EXAMPLE.COM',
  ])('accepts %s', (href) => {
    expect(isOpenableLink(href)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///C:/secret.txt',
    'ftp://example.com',
    'example.com',
    '',
    '//example.com',
  ])('refuses %s', (href) => {
    expect(isOpenableLink(href)).toBe(false)
  })
})

describe('openLink', () => {
  it('clicks an anchor that opens a new tab and gives the page no access to the app', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.href).toBe('https://example.com/')
      expect(this.target).toBe('_blank')
      expect(this.rel).toBe('noopener noreferrer')
    })
    expect(openLink('https://example.com')).toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('opens an email and a phone number the same way', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    expect(openLink('mailto:someone@example.com')).toBe(true)
    expect(openLink('tel:+34600111222')).toBe(true)
    expect(click).toHaveBeenCalledTimes(2)
  })

  it('does nothing for an address that may not be opened', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    expect(openLink('javascript:alert(1)')).toBe(false)
    expect(click).not.toHaveBeenCalled()
  })

  it('leaves nothing behind in the page', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const before = document.body.innerHTML
    openLink('https://example.com')
    expect(document.body.innerHTML).toBe(before)
  })
})

describe('openLink in the apps', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__
    vi.resetModules()
    vi.doUnmock('@tauri-apps/plugin-opener')
    vi.doUnmock('@capacitor/browser')
    vi.doUnmock('@capacitor/core')
  })

  it('uses the system browser in the desktop app', async () => {
    const openUrl = vi.fn().mockResolvedValue(undefined)
    vi.doMock('@tauri-apps/plugin-opener', () => ({ openUrl }))
    ;(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { openLink: open } = await import('./openLink')
    expect(open('https://example.com')).toBe(true)
    expect(openUrl).toHaveBeenCalledWith('https://example.com')
    expect(click).not.toHaveBeenCalled()
  })

  it('uses the phone browser for web addresses on Android', async () => {
    const browserOpen = vi.fn().mockResolvedValue(undefined)
    vi.doMock('@capacitor/browser', () => ({ Browser: { open: browserOpen } }))
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { openLink: open } = await import('./openLink')
    expect(open('https://example.com')).toBe(true)
    expect(browserOpen).toHaveBeenCalledWith({ url: 'https://example.com' })
    expect(click).not.toHaveBeenCalled()
  })

  it('leaves emails and phone numbers to the system on Android', async () => {
    const browserOpen = vi.fn().mockResolvedValue(undefined)
    vi.doMock('@capacitor/browser', () => ({ Browser: { open: browserOpen } }))
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { openLink: open } = await import('./openLink')
    expect(open('mailto:someone@example.com')).toBe(true)
    expect(browserOpen).not.toHaveBeenCalled()
    expect(click).toHaveBeenCalledTimes(1)
  })
})
