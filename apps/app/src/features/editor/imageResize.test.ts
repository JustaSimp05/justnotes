import { describe, expect, it } from 'vitest'
import {
  KEY_STEP,
  MAX_WIDTH,
  MIN_WIDTH,
  clampWidth,
  percentOf,
  stepWidth,
  widthFromDrag,
} from './imageResize'

describe('clampWidth', () => {
  it('keeps a width in range, rounded', () => {
    expect(clampWidth(40.4)).toBe(40)
    expect(clampWidth(40.6)).toBe(41)
  })

  it('never goes under the minimum or over the whole note', () => {
    expect(clampWidth(0)).toBe(MIN_WIDTH)
    expect(clampWidth(-30)).toBe(MIN_WIDTH)
    expect(clampWidth(250)).toBe(MAX_WIDTH)
  })
})

describe('widthFromDrag', () => {
  it('grows when the handle goes to the right and shrinks when it goes to the left', () => {
    expect(widthFromDrag(400, 100, 800)).toBe(63)
    expect(widthFromDrag(400, -200, 800)).toBe(25)
  })

  it('does the opposite in a right-to-left language', () => {
    expect(widthFromDrag(400, 100, 800, true)).toBe(38)
    expect(widthFromDrag(400, -100, 800, true)).toBe(63)
  })

  it('stops at the edges of the note', () => {
    expect(widthFromDrag(400, 5000, 800)).toBe(100)
    expect(widthFromDrag(400, -5000, 800)).toBe(MIN_WIDTH)
  })

  it('shows the whole width when the note has no size yet', () => {
    expect(widthFromDrag(0, 10, 0)).toBe(100)
  })
})

describe('stepWidth', () => {
  it('moves by one step and stays in range', () => {
    expect(stepWidth(50, 1)).toBe(50 + KEY_STEP)
    expect(stepWidth(50, -1)).toBe(50 - KEY_STEP)
    expect(stepWidth(95, 1)).toBe(100)
    expect(stepWidth(15, -1)).toBe(MIN_WIDTH)
  })
})

describe('percentOf', () => {
  it('is the share of the note that the picture takes', () => {
    expect(percentOf(300, 600)).toBe(50)
    expect(percentOf(900, 600)).toBe(100)
  })

  it('is the whole width when the note has no size (for example in tests)', () => {
    expect(percentOf(0, 0)).toBe(100)
  })
})
