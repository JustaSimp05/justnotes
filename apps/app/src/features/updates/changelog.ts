// What the CHANGELOG says about each version, read into pieces the app can show. Only the part of
// the format the file uses is understood: "## [version] - date", "### Group" and "- item" lines
// (an item can go on in the lines after it).

export type ReleaseGroup = {
  // As written in the file: Added, Changed, Fixed...
  title: string
  items: string[]
}

export type ReleaseNotes = {
  version: string
  // As written (2026-12-17), or null when the heading has none.
  date: string | null
  groups: ReleaseGroup[]
}

const VERSION_HEADING = /^##\s+\[([^\]]+)\](?:\s*-\s*(\S+))?\s*$/

// The versions of the text, in the order they are written (the newest first in a changelog). The
// part about versions that were not released yet ([Unreleased]) is left out.
export function parseChangelog(text: string): ReleaseNotes[] {
  const releases: ReleaseNotes[] = []
  let release: ReleaseNotes | null = null
  let group: ReleaseGroup | null = null
  let item = -1

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd()
    const heading = VERSION_HEADING.exec(line)
    if (heading) {
      group = null
      item = -1
      if (heading[1].toLowerCase() === 'unreleased') {
        release = null
      } else {
        release = { version: heading[1], date: heading[2] ?? null, groups: [] }
        releases.push(release)
      }
      continue
    }
    if (release === null) continue
    if (line.startsWith('## ')) {
      release = null
      group = null
      continue
    }
    if (line.startsWith('### ')) {
      group = { title: line.slice(4).trim(), items: [] }
      release.groups.push(group)
      item = -1
      continue
    }
    if (group === null) continue
    if (line.startsWith('- ')) {
      group.items.push(line.slice(2).trim())
      item = group.items.length - 1
    } else if (line.trim() !== '' && item >= 0) {
      group.items[item] = `${group.items[item]} ${line.trim()}`
    }
  }
  return releases
}

// The notes of one version, or null when the text has none for it.
export function notesFor(releases: readonly ReleaseNotes[], version: string): ReleaseNotes | null {
  return releases.find((release) => release.version === version) ?? null
}
