import { describe, expect, it } from 'vitest'
import { buildManifest } from './updaterManifest.mjs'

describe('buildManifest', () => {
  it('describes the installer for the updater of Tauri', () => {
    expect(
      buildManifest({
        version: '0.9.0-alpha.1',
        notes: '### Added\n\n- Updates',
        pubDate: '2026-12-20T00:00:00.000Z',
        installerUrl: 'https://example.test/JustNotes_0.9.0-alpha.1_x64-setup.exe',
        signature: 'c2lnbmF0dXJl\n',
      }),
    ).toEqual({
      version: '0.9.0-alpha.1',
      notes: '### Added\n\n- Updates',
      pub_date: '2026-12-20T00:00:00.000Z',
      platforms: {
        'windows-x86_64': {
          signature: 'c2lnbmF0dXJl',
          url: 'https://example.test/JustNotes_0.9.0-alpha.1_x64-setup.exe',
        },
      },
    })
  })
})
