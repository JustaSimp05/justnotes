import { isHexColor, normalizeHex } from './colors'

// How many of the colors the user chose last are remembered.
export const MAX_RECENT_COLORS = 8

// The list with a color put first, with no repeats, and no more than MAX_RECENT_COLORS. The list
// that comes in is not changed. A color that is not a color leaves the list as it was.
export function addRecentColor(recent: readonly string[], color: string): string[] {
  const hex = normalizeHex(color)
  if (hex === null) return [...recent]
  return [hex, ...recent.filter((other) => other !== hex)].slice(0, MAX_RECENT_COLORS)
}

// Reads a saved list: what is not a color is dropped, never an error.
export function parseRecentColors(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const colors: string[] = []
  for (const item of value) {
    if (isHexColor(item) && !colors.includes(item)) colors.push(item)
  }
  return colors.slice(0, MAX_RECENT_COLORS)
}
