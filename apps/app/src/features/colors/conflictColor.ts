import { hexToHsv, isNearYellow } from './colors'

// The color of the notes and folders in conflict is yellow, and a color chosen by the user must
// not be mistaken for it. When one of their colors looks like that yellow, the color of conflicts
// changes to another one: the one that is the most different from everything the user has.

// The hues (in degrees) conflicts can take instead of yellow, all of them far from it.
export const CONFLICT_HUES: readonly number[] = [142, 188, 217, 262, 293, 340]

// The hue of each color the app can have as its accent, for keeping the conflicts away from it too.
export const ACCENT_HUES = {
  red: 0,
  orange: 25,
  green: 142,
  teal: 175,
  blue: 217,
  violet: 262,
  pink: 330,
} as const

// A color with less saturation or brightness than this is a gray or a black: it has no hue to
// get confused with.
const MIN_SATURATION = 0.2
const MIN_BRIGHTNESS = 0.15

// How far apart two hues are, from 0 to 180 degrees (the hues go around a circle).
export function hueDistance(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360
  return difference > 180 ? 360 - difference : difference
}

// The hue of a color, or null when it has none worth counting (a gray, white or black).
export function colorHue(hex: string): number | null {
  const { h, s, v } = hexToHsv(hex)
  return s < MIN_SATURATION || v < MIN_BRIGHTNESS ? null : h
}

// The hue conflicts should be shown with, given the colors the user chose: null to keep the
// yellow, which is when none of them looks like it. `extraHues` are hues to keep away from too, such
// as the one of the accent.
export function conflictHueFor(
  colors: readonly string[],
  extraHues: readonly number[] = [],
): number | null {
  if (!colors.some(isNearYellow)) return null
  const used = [...colors.map(colorHue).filter((hue) => hue !== null), ...extraHues]
  let best: number = CONFLICT_HUES[0] ?? 0
  let bestDistance = -1
  for (const candidate of CONFLICT_HUES) {
    const nearest = Math.min(...used.map((hue) => hueDistance(candidate, hue)))
    if (nearest > bestDistance) {
      best = candidate
      bestDistance = nearest
    }
  }
  return best
}

// Paints conflicts with a hue, or with the yellow again when it is null. The colors for each theme
// that come from the hue are in index.css.
export function applyConflictHue(hue: number | null, root: HTMLElement = document.documentElement) {
  if (hue === null) {
    root.removeAttribute('data-conflict-hue')
    root.style.removeProperty('--conflict-hue')
  } else {
    root.setAttribute('data-conflict-hue', String(hue))
    root.style.setProperty('--conflict-hue', String(hue))
  }
}
