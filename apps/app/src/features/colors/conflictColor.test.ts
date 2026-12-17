import { afterEach, describe, expect, it } from 'vitest'
import {
  ACCENT_HUES,
  applyConflictHue,
  colorHue,
  CONFLICT_HUES,
  conflictHueFor,
  hueDistance,
} from './conflictColor'
import { hsvToHex, isNearYellow } from './colors'

const hueOnly = (h: number) => hsvToHex({ h, s: 0.85, v: 0.85 })

describe('hueDistance', () => {
  it('goes the short way around the circle', () => {
    expect(hueDistance(10, 350)).toBe(20)
    expect(hueDistance(350, 10)).toBe(20)
    expect(hueDistance(0, 180)).toBe(180)
    expect(hueDistance(90, 90)).toBe(0)
    expect(hueDistance(0, 270)).toBe(90)
  })
})

describe('colorHue', () => {
  it('gives the hue of a color', () => {
    expect(colorHue('#ff0000')).toBe(0)
    expect(colorHue('#0000ff')).toBe(240)
  })

  it('gives none for a gray, a white or a black', () => {
    expect(colorHue('#808080')).toBeNull()
    expect(colorHue('#ffffff')).toBeNull()
    expect(colorHue('#000000')).toBeNull()
    expect(colorHue('#050200')).toBeNull()
  })
})

describe('the hues conflicts can take', () => {
  it('are all far from yellow, so they cannot be mistaken for it', () => {
    for (const hue of CONFLICT_HUES) {
      expect(isNearYellow(hueOnly(hue))).toBe(false)
      expect(hueDistance(hue, 50)).toBeGreaterThan(60)
    }
  })
})

describe('conflictHueFor', () => {
  it('keeps the yellow while no color looks like it', () => {
    expect(conflictHueFor([])).toBeNull()
    expect(conflictHueFor(['#dc2626', '#2563eb', '#808080'])).toBeNull()
    expect(conflictHueFor(['#f97316', '#84cc16'])).toBeNull()
  })

  it('changes as soon as one color looks like yellow', () => {
    for (const yellow of ['#facc15', '#eab308', '#ffff00', '#fde047']) {
      expect(conflictHueFor(['#2563eb', yellow])).not.toBeNull()
    }
  })

  it('gives one of the hues it can take', () => {
    const hue = conflictHueFor(['#facc15'])
    expect(CONFLICT_HUES).toContain(hue)
  })

  it('keeps away from the colors the user has', () => {
    const used = ['#facc15', hueOnly(142), hueOnly(188)]
    const hue = conflictHueFor(used)
    expect(hue).not.toBeNull()
    for (const color of used) {
      const other = colorHue(color)
      if (other !== null && !isNearYellow(color)) {
        expect(hueDistance(hue ?? 0, other)).toBeGreaterThan(30)
      }
    }
  })

  it('picks the hue that is the furthest from all the colors', () => {
    const used = ['#facc15', hueOnly(142), hueOnly(262)]
    const hue = conflictHueFor(used) ?? -1
    const nearest = (candidate: number) =>
      Math.min(...used.map((color) => hueDistance(candidate, colorHue(color) ?? 0)))
    for (const candidate of CONFLICT_HUES) {
      expect(nearest(hue)).toBeGreaterThanOrEqual(nearest(candidate))
    }
  })

  it('does not take the hue of the accent either', () => {
    const withoutAccent = conflictHueFor(['#facc15']) ?? -1
    const withAccent = conflictHueFor(['#facc15'], [withoutAccent])
    expect(withAccent).not.toBe(withoutAccent)
    // Whatever the accent is, the hue chosen is the furthest one from it and from the yellow.
    const yellowHue = colorHue('#facc15') ?? 0
    for (const accent of Object.values(ACCENT_HUES)) {
      const nearest = (candidate: number) =>
        Math.min(hueDistance(candidate, yellowHue), hueDistance(candidate, accent))
      const chosen = conflictHueFor(['#facc15'], [accent]) ?? -1
      for (const candidate of CONFLICT_HUES) {
        expect(nearest(chosen)).toBeGreaterThanOrEqual(nearest(candidate))
      }
    }
  })

  it('ignores grays when it looks for a hue to avoid', () => {
    expect(conflictHueFor(['#facc15', '#808080', '#000000'])).toBe(conflictHueFor(['#facc15']))
  })

  it('is always the same for the same colors', () => {
    const colors = ['#facc15', '#16a34a', '#7c3aed']
    expect(conflictHueFor(colors)).toBe(conflictHueFor([...colors].reverse()))
  })

  it('still gives a hue when the user has a color in every hue', () => {
    const everything = [0, 45, 90, 135, 180, 225, 270, 315].map(hueOnly)
    expect(CONFLICT_HUES).toContain(conflictHueFor([...everything, '#facc15']))
  })
})

describe('applyConflictHue', () => {
  afterEach(() => applyConflictHue(null))

  it('sets the hue on the page, and takes it away to go back to yellow', () => {
    applyConflictHue(262)
    expect(document.documentElement.getAttribute('data-conflict-hue')).toBe('262')
    expect(document.documentElement.style.getPropertyValue('--conflict-hue')).toBe('262')
    applyConflictHue(null)
    expect(document.documentElement.hasAttribute('data-conflict-hue')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--conflict-hue')).toBe('')
  })

  it('can paint any element', () => {
    const element = document.createElement('div')
    applyConflictHue(142, element)
    expect(element.getAttribute('data-conflict-hue')).toBe('142')
  })
})
