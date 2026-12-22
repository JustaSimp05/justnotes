// The name of the person, kept with the account. It is only for showing: nothing depends on it.

export const MAX_NAME_LENGTH = 50
// The key of the name in the metadata of the user of the account.
export const NAME_KEY = 'display_name'

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim()
}

// The name written in the metadata of a user, or null when there is none.
export function nameFromMetadata(metadata: unknown): string | null {
  if (typeof metadata !== 'object' || metadata === null) return null
  const value = (metadata as Record<string, unknown>)[NAME_KEY]
  if (typeof value !== 'string') return null
  return cleanName(value) || null
}
