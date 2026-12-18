import { describe, expect, it } from 'vitest'
import { APP_VERSION } from '../../appVersion'
import { notesFor } from './changelog'
import { BUNDLED_RELEASES } from './changelogSource'

describe('BUNDLED_RELEASES', () => {
  it('has the notes of the version of the app, so What’s new is never empty', () => {
    const notes = notesFor(BUNDLED_RELEASES, APP_VERSION)
    expect(notes).not.toBeNull()
    expect(notes?.groups.some((group) => group.items.length > 0)).toBe(true)
  })
})
