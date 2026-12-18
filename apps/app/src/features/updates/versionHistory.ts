import type { ReleaseNotes } from './changelog'

// A version of the app that ran on this device, with what it brought.
export type VersionEntry = {
  version: string
  // When it ran for the first time on this device.
  firstRunAt: number
  // What changed in it. Null when nothing was written about it.
  notes: ReleaseNotes | null
  // Whether the user was told about it. A version the user came to by updating is told once; the
  // one a fresh install starts with is not.
  announced: boolean
}

export type Registration = {
  // The entry of the version that is running.
  entry: VersionEntry
  // True when this version was not in the history yet.
  isNew: boolean
  // The version the device had before, when this one is an update.
  updatedFrom: string | null
}

// The history, the newest first.
export function sortHistory(entries: readonly VersionEntry[]): VersionEntry[] {
  return [...entries].sort((a, b) => b.firstRunAt - a.firstRunAt)
}

// Writes down that `current` is running. The history starts with the first version that did it, so
// the versions before it are not there. A device with no history that already has notes did not
// just get the app: it was updated into this version, so the user is told about it.
export function registerVersion(
  entries: readonly VersionEntry[],
  current: string,
  notes: ReleaseNotes | null,
  now: number,
  hasData: boolean,
): Registration {
  const known = entries.find((entry) => entry.version === current)
  if (known) return { entry: known, isNew: false, updatedFrom: null }
  const previous = sortHistory(entries)[0]
  const fresh = previous === undefined && !hasData
  return {
    entry: { version: current, firstRunAt: now, notes, announced: fresh },
    isNew: true,
    updatedFrom: previous?.version ?? null,
  }
}
