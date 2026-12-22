import { describe, expect, it } from 'vitest'
import {
  DOUBLE_TAP_SCALE,
  MAX_SCALE,
  clampScale,
  clampView,
  distance,
  initialView,
  midpoint,
  toggleZoom,
  wheelScale,
  zoomAt,
} from './imageZoom'

const screen = { width: 400, height: 800 }
const picture = { width: 400, height: 300 }

describe('clampScale', () => {
  it('keeps the zoom between the whole picture and the maximum', () => {
    expect(clampScale(0.2)).toBe(1)
    expect(clampScale(3)).toBe(3)
    expect(clampScale(99)).toBe(MAX_SCALE)
    expect(clampScale(Number.NaN)).toBe(1)
  })
})

describe('clampView', () => {
  it('keeps the picture in the middle while it is smaller than the screen', () => {
    expect(clampView({ scale: 1, x: 80, y: -40 }, screen, picture)).toEqual({
      scale: 1,
      x: 0,
      y: 0,
    })
  })

  it('lets it move only as far as its edge reaches the edge of the screen', () => {
    // At 2x the picture is 800 wide on a screen 400 wide: 200 of room on each side.
    expect(clampView({ scale: 2, x: 999, y: 0 }, screen, picture).x).toBe(200)
    expect(clampView({ scale: 2, x: -999, y: 0 }, screen, picture).x).toBe(-200)
    // It is 600 high on a screen 800 high, so it cannot move up or down.
    expect(clampView({ scale: 2, x: 0, y: 150 }, screen, picture).y).toBe(0)
  })
})

describe('zoomAt', () => {
  it('keeps still the point that is being zoomed', () => {
    const focus = { x: 100, y: -50 }
    const view = zoomAt(initialView, 2, focus)
    // The point of the picture under the focus is (focus - move) / scale, and it did not change.
    expect((focus.x - view.x) / view.scale).toBeCloseTo(focus.x / 1)
    expect((focus.y - view.y) / view.scale).toBeCloseTo(focus.y / 1)
  })

  it('does not go past the limits', () => {
    expect(zoomAt(initialView, 50, { x: 0, y: 0 }).scale).toBe(MAX_SCALE)
    expect(zoomAt({ scale: 2, x: 0, y: 0 }, 0.1, { x: 0, y: 0 }).scale).toBe(1)
  })
})

describe('toggleZoom', () => {
  it('zooms in on a double tap, and goes back on the next', () => {
    const zoomed = toggleZoom(initialView, { x: 10, y: 10 })
    expect(zoomed.scale).toBe(DOUBLE_TAP_SCALE)
    expect(toggleZoom(zoomed, { x: 0, y: 0 })).toEqual(initialView)
  })
})

describe('fingers', () => {
  it('measures the distance and the middle between two fingers', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
    expect(midpoint({ x: 0, y: 0 }, { x: 10, y: 20 })).toEqual({ x: 5, y: 10 })
  })
})

describe('wheelScale', () => {
  it('zooms in when the wheel goes up and out when it goes down', () => {
    expect(wheelScale(2, -100)).toBeGreaterThan(2)
    expect(wheelScale(2, 100)).toBeLessThan(2)
  })
})
