import { describe, expect, it, vi } from 'vitest'
import { checkForUpdate, newestRelease } from './release'

const raw = (tag: string, extra: Record<string, unknown> = {}) => ({
  tag_name: tag,
  draft: false,
  body: '### Added\n\n- Tags\n\n### Fixed\n\n- A bug',
  html_url: `https://example.test/${tag}`,
  published_at: '2026-12-17T00:00:00Z',
  assets: [
    { name: 'JustNotes.apk', browser_download_url: 'https://example.test/a.apk', size: 10 },
    { name: 'broken' },
  ],
  ...extra,
})

const reply = (json: unknown, ok = true) =>
  vi.fn(async () => ({ ok, json: async () => json }) as Response)

describe('newestRelease', () => {
  it('takes the highest version, skips drafts and what is not a version', () => {
    const release = newestRelease([
      raw('v0.8.0-alpha.1'),
      raw('v0.10.0-alpha.1'),
      raw('v9.9.9', { draft: true }),
      raw('nightly'),
    ])
    expect(release?.version).toBe('0.10.0-alpha.1')
  })

  it('reads the notes, the page and the files of the release', () => {
    const release = newestRelease([raw('v0.9.0-alpha.1')])
    expect(release?.notes.groups).toEqual([
      { title: 'Added', items: ['Tags'] },
      { title: 'Fixed', items: ['A bug'] },
    ])
    expect(release?.pageUrl).toBe('https://example.test/v0.9.0-alpha.1')
    expect(release?.assets).toEqual([
      { name: 'JustNotes.apk', url: 'https://example.test/a.apk', size: 10 },
    ])
  })

  it('returns null when there is nothing usable', () => {
    expect(newestRelease([])).toBeNull()
    expect(newestRelease({ message: 'rate limited' })).toBeNull()
    expect(newestRelease([null, 3])).toBeNull()
  })
})

describe('checkForUpdate', () => {
  it('says there is an update when a newer version is published', async () => {
    const result = await checkForUpdate('0.8.0-alpha.1', reply([raw('v0.9.0-alpha.1')]))
    expect(result.status).toBe('available')
  })

  it('says the app is current when nothing newer is published', async () => {
    expect((await checkForUpdate('0.9.0-alpha.1', reply([raw('v0.9.0-alpha.1')]))).status).toBe(
      'current',
    )
    expect((await checkForUpdate('1.0.0', reply([raw('v0.9.0-alpha.1')]))).status).toBe('current')
  })

  it('is unavailable, and never throws, without a connection or with a bad answer', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect((await checkForUpdate('0.8.0', offline)).status).toBe('unavailable')
    expect((await checkForUpdate('0.8.0', reply({}, false))).status).toBe('unavailable')
    expect((await checkForUpdate('0.8.0', reply('x'))).status).toBe('unavailable')
  })
})
