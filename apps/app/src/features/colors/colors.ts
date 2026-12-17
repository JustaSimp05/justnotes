// Colors chosen by the user, written as hex ("#rrggbb"). Pure functions only: reading and writing
// hex, moving between hex and the hue/saturation/brightness of a color picker, choosing a text color
// that can be read on top of a color, and telling how close a color is to the yellow of conflicts.

export type Rgb = { r: number; g: number; b: number }

// Hue in degrees (0 to 360, 360 excluded), saturation and brightness from 0 to 1.
export type Hsv = { h: number; s: number; v: number }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// "#rrggbb" in lowercase, from what a person can type: with or without "#", three or six digits,
// capital letters or not, with spaces around. Null when it is not a color.
export function normalizeHex(input: string): string | null {
  const text = input.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(text)) {
    return (
      '#' +
      [...text]
        .map((digit) => digit + digit)
        .join('')
        .toLowerCase()
    )
  }
  if (/^[0-9a-f]{6}$/i.test(text)) return '#' + text.toLowerCase()
  return null
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value)
}

export function hexToRgb(hex: string): Rgb {
  const normal = normalizeHex(hex)
  if (normal === null) throw new Error(`Not a color: ${hex}`)
  return {
    r: parseInt(normal.slice(1, 3), 16),
    g: parseInt(normal.slice(3, 5), 16),
    b: parseInt(normal.slice(5, 7), 16),
  }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const delta = max - Math.min(red, green, blue)
  let h = 0
  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6
    else if (max === green) h = (blue - red) / delta + 2
    else h = (red - green) / delta + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max }
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const hue = ((h % 360) + 360) % 360
  const saturation = clamp(s, 0, 1)
  const value = clamp(v, 0, 1)
  const chroma = value * saturation
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = value - chroma
  const [r, g, b] =
    hue < 60
      ? [chroma, x, 0]
      : hue < 120
        ? [x, chroma, 0]
        : hue < 180
          ? [0, chroma, x]
          : hue < 240
            ? [0, x, chroma]
            : hue < 300
              ? [x, 0, chroma]
              : [chroma, 0, x]
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }
}

export function hexToHsv(hex: string): Hsv {
  return rgbToHsv(hexToRgb(hex))
}

export function hsvToHex(hsv: Hsv): string {
  return rgbToHex(hsvToRgb(hsv))
}

// How bright a color looks, from 0 (black) to 1 (white), as defined for web accessibility.
function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const channel = (value: number) => {
    const unit = value / 255
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

// How different two colors look next to each other, from 1 (the same) to 21 (black and white).
export function contrastRatio(a: string, b: string): number {
  const first = luminance(a)
  const second = luminance(b)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

const LIGHT_TEXT = '#ffffff'
// Pure black: with a softer dark, some middle colors cannot reach a contrast of 4.5 with either text.
const DARK_TEXT = '#000000'

// The text color, white or black, that is easier to read on top of the color.
export function readableTextColor(background: string): string {
  return contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT
}

// The hue of the yellow used for conflicts, and how far from it (in degrees) a hue stops
// counting as yellow.
const YELLOW_HUE = 50
const YELLOW_RANGE = 25

// How much a color looks like yellow: 0 when it does not, up to 1 for a bright, strong yellow.
// It depends on the hue, and a pale (nearly gray) or dark (nearly black) color counts for less.
export function yellowDegree(hex: string): number {
  const { h, s, v } = hexToHsv(hex)
  const nearHue = Math.max(0, 1 - Math.abs(h - YELLOW_HUE) / YELLOW_RANGE)
  return nearHue * Math.min(1, s / 0.4) * Math.min(1, v / 0.5)
}

// From this degree, the color is taken as too close to the yellow of conflicts.
export const NEAR_YELLOW = 0.5

export function isNearYellow(hex: string): boolean {
  return yellowDegree(hex) >= NEAR_YELLOW
}
