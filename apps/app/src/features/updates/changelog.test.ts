import { describe, expect, it } from 'vitest'
import { notesFor, parseChangelog } from './changelog'

const TEXT = `# Changelog

## [Unreleased]

### Added

- Something not released

## [0.9.0-alpha.1] - 2026-12-20

### Added

- Updates from inside the app, with a long
  description on two lines.
- A second item with \`code\`

### Fixed

- A bug

## [0.8.0-alpha.1] - 2026-12-17

### Added

- Tags
`

describe('parseChangelog', () => {
  it('reads the versions, newest first, and leaves out the unreleased part', () => {
    expect(parseChangelog(TEXT).map((release) => release.version)).toEqual([
      '0.9.0-alpha.1',
      '0.8.0-alpha.1',
    ])
  })

  it('reads the date and the groups of a version', () => {
    const [release] = parseChangelog(TEXT)
    expect(release.date).toBe('2026-12-20')
    expect(release.groups.map((group) => group.title)).toEqual(['Added', 'Fixed'])
  })

  it('joins an item that goes on in the next lines', () => {
    const [release] = parseChangelog(TEXT)
    expect(release.groups[0].items).toEqual([
      'Updates from inside the app, with a long description on two lines.',
      'A second item with `code`',
    ])
  })

  it('reads text with Windows line endings', () => {
    const releases = parseChangelog(TEXT.replace(/\n/g, '\r\n'))
    expect(releases[1].groups[0].items).toEqual(['Tags'])
  })

  it('has a null date when the heading has none', () => {
    expect(parseChangelog('## [1.0.0-x]\n\n### Added\n\n- a')[0].date).toBeNull()
  })

  it('returns nothing for a text with no versions', () => {
    expect(parseChangelog('hello')).toEqual([])
  })
})

describe('notesFor', () => {
  it('finds a version or returns null', () => {
    const releases = parseChangelog(TEXT)
    expect(notesFor(releases, '0.8.0-alpha.1')?.groups[0].items).toEqual(['Tags'])
    expect(notesFor(releases, '9.9.9')).toBeNull()
  })
})
