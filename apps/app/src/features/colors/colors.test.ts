import { describe, expect, it } from 'vitest'
import {
  contrastRatio,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  isHexColor,
  isNearYellow,
  normalizeHex,
  readableTextColor,
  rgbToHex,
  yellowDegree,
} from './colors'

describe('normalizeHex', () => {
  it('accepts what a person can type', () => {
    expect(normalizeHex('#C580BB')).toBe('#c580bb')
    expect(normalizeHex('c580bb')).toBe('#c580bb')
    expect(normalizeHex('  #c580bb  ')).toBe('#c580bb')
    expect(normalizeHex('#abc')).toBe('#aabbcc')
    expect(normalizeHex('F00')).toBe('#ff0000')
  })

  it('refuses what is not a color', () => {
    for (const text of ['', '#', 'red', '#12', '#1234', '#12345', '#1234567', '#gggggg', '##fff']) {
      expect(normalizeHex(text)).toBeNull()
    }
  })
})

describe('isHexColor', () => {
  it('is true only for a hex in the form that is stored', () => {
    expect(isHexColor('#c580bb')).toBe(true)
    expect(isHexColor('#C580BB')).toBe(false)
    expect(isHexColor('#abc')).toBe(false)
    expect(isHexColor('blue')).toBe(false)
    expect(isHexColor(null)).toBe(false)
    expect(isHexColor(5)).toBe(false)
  })
})

describe('rgb', () => {
  it('goes from hex to numbers and back', () => {
    expect(hexToRgb('#c580bb')).toEqual({ r: 197, g: 128, b: 187 })
    expect(rgbToHex({ r: 197, g: 128, b: 187 })).toBe('#c580bb')
  })

  it('keeps the numbers inside the range', () => {
    expect(rgbToHex({ r: -5, g: 300, b: 127.6 })).toBe('#00ff80')
  })

  it('refuses a hex that is not a color', () => {
    expect(() => hexToRgb('blue')).toThrow()
  })
})

describe('hsv', () => {
  it('knows the main colors', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 })
    expect(hexToHsv('#00ff00')).toEqual({ h: 120, s: 1, v: 1 })
    expect(hexToHsv('#0000ff')).toEqual({ h: 240, s: 1, v: 1 })
    expect(hexToHsv('#ffffff')).toEqual({ h: 0, s: 0, v: 1 })
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 })
    expect(hexToHsv('#808080').s).toBe(0)
  })

  it('makes a hex from hue, saturation and brightness', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#ff0000')
    expect(hsvToHex({ h: 60, s: 1, v: 1 })).toBe('#ffff00')
    expect(hsvToHex({ h: 180, s: 1, v: 0.5 })).toBe('#008080')
    expect(hsvToHex({ h: 0, s: 0, v: 1 })).toBe('#ffffff')
  })

  it('takes a hue outside the circle to the circle, and keeps the rest in range', () => {
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000')
    expect(hsvToHex({ h: -120, s: 1, v: 1 })).toBe('#0000ff')
    expect(hsvToHex({ h: 0, s: 2, v: 5 })).toBe('#ff0000')
  })

  it('comes back to the same hex for a lot of colors', () => {
    for (let r = 0; r < 256; r += 15) {
      for (let g = 0; g < 256; g += 15) {
        for (let b = 0; b < 256; b += 15) {
          const hex = rgbToHex({ r, g, b })
          expect(hsvToHex(hexToHsv(hex))).toBe(hex)
        }
      }
    }
  })

  it('comes back to the same hex for the colors of the old palette', () => {
    for (const hex of [
      '#dc2626',
      '#ea580c',
      '#16a34a',
      '#0d9488',
      '#2563eb',
      '#7c3aed',
      '#db2777',
    ]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })
})

describe('contrastRatio and readableTextColor', () => {
  it('is 21 for black and white and 1 for the same color', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#c580bb', '#c580bb')).toBeCloseTo(1, 5)
    expect(contrastRatio('#000000', '#ffffff')).toBe(contrastRatio('#ffffff', '#000000'))
  })

  it('gives white letters on dark colors and black letters on light ones', () => {
    expect(readableTextColor('#000000')).toBe('#ffffff')
    expect(readableTextColor('#dc2626')).toBe('#ffffff')
    expect(readableTextColor('#2563eb')).toBe('#ffffff')
    expect(readableTextColor('#ffffff')).toBe('#000000')
    expect(readableTextColor('#eab308')).toBe('#000000')
    expect(readableTextColor('#c580bb')).toBe('#000000')
  })

  it('reaches a readable contrast for every color of a grid', () => {
    for (let r = 0; r < 256; r += 51) {
      for (let g = 0; g < 256; g += 51) {
        for (let b = 0; b < 256; b += 51) {
          const hex = rgbToHex({ r, g, b })
          expect(contrastRatio(hex, readableTextColor(hex))).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
})

describe('yellowDegree and isNearYellow', () => {
  it('takes the yellows of conflicts as yellow', () => {
    for (const hex of ['#eab308', '#facc15', '#ffff00', '#fef08a']) {
      expect(isNearYellow(hex)).toBe(true)
    }
    expect(yellowDegree('#facc15')).toBeGreaterThan(0.9)
  })

  it('does not take the colors of the old palette as yellow', () => {
    for (const hex of [
      '#dc2626',
      '#ea580c',
      '#16a34a',
      '#0d9488',
      '#2563eb',
      '#7c3aed',
      '#db2777',
      '#6b7280',
    ]) {
      expect(isNearYellow(hex)).toBe(false)
    }
  })

  it('does not take orange, lime or brown as yellow', () => {
    expect(isNearYellow('#f97316')).toBe(false)
    expect(isNearYellow('#84cc16')).toBe(false)
    expect(isNearYellow('#78350f')).toBe(false)
  })

  it('counts a gray or a very dark color as no yellow', () => {
    expect(yellowDegree('#808080')).toBe(0)
    expect(yellowDegree('#ffffff')).toBe(0)
    expect(yellowDegree('#000000')).toBe(0)
    expect(isNearYellow('#2a2400')).toBe(false)
  })

  it('goes down the further the hue is', () => {
    expect(yellowDegree('#ffd400')).toBeGreaterThan(yellowDegree('#ffa600'))
    expect(yellowDegree('#ffa600')).toBeGreaterThan(yellowDegree('#ff6a00'))
  })

  it('stays between 0 and 1', () => {
    for (let hue = 0; hue < 360; hue += 10) {
      const degree = yellowDegree(hsvToHex({ h: hue, s: 1, v: 1 }))
      expect(degree).toBeGreaterThanOrEqual(0)
      expect(degree).toBeLessThanOrEqual(1)
    }
  })
})
