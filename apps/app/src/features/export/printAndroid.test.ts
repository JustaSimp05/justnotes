import { describe, expect, it, vi } from 'vitest'
import { createAndroidPrint } from './printAndroid'
import type { PrintPagePlugin } from './printAndroid'

function fakePlugin() {
  const calls: string[] = []
  let received = ''
  const plugin: PrintPagePlugin = {
    begin: vi.fn(async () => {
      calls.push('begin')
    }),
    append: vi.fn(async ({ data }) => {
      calls.push('append')
      received += data
    }),
    print: vi.fn(async () => {
      calls.push('print')
    }),
  }
  return { plugin, calls, received: () => received }
}

describe('createAndroidPrint', () => {
  it('sends a full page, then asks to print it with the title', async () => {
    const { plugin, calls, received } = fakePlugin()
    await createAndroidPrint(plugin)('<p>Hello</p>', { title: 'My <note>', lang: 'es', dir: 'ltr' })
    expect(calls).toEqual(['begin', 'append', 'print'])
    const page = received()
    expect(page).toContain('<!doctype html>')
    expect(page).toContain('lang="es"')
    expect(page).toContain('data-theme="light"')
    expect(page).toContain('<title>My &#60;note&#62;</title>')
    expect(page).toContain('<div class="rich-text print-note"><p>Hello</p></div>')
    expect(plugin.print).toHaveBeenCalledWith({ title: 'My <note>' })
  })

  it('sends a big page in pieces that put together are the same page', async () => {
    const { plugin, calls, received } = fakePlugin()
    const big = `<p>${'ñ日本'.repeat(300_000)}</p>`
    await createAndroidPrint(plugin)(big, { title: 'Big', lang: 'en', dir: 'ltr' })
    expect(calls.filter((call) => call === 'append').length).toBeGreaterThan(1)
    expect(calls[calls.length - 1]).toBe('print')
    expect(received()).toContain(big)
  })

  it('does not print when a piece could not be sent', async () => {
    const { plugin } = fakePlugin()
    plugin.append = vi.fn().mockRejectedValue(new Error('bridge'))
    await expect(
      createAndroidPrint(plugin)('<p>x</p>', { title: 'T', lang: 'en', dir: 'ltr' }),
    ).rejects.toThrow('bridge')
    expect(plugin.print).not.toHaveBeenCalled()
  })
})
