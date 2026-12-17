import { describe, expect, it } from 'vitest'
import { addRecentColor, MAX_RECENT_COLORS, parseRecentColors } from './recentColors'

describe('addRecentColor', () => {
  it('puts the color first', () => {
    expect(addRecentColor(['#111111', '#222222'], '#333333')).toEqual([
      '#333333',
      '#111111',
      '#222222',
    ])
  })

  it('writes the color in the form that is stored', () => {
    expect(addRecentColor([], 'ABC')).toEqual(['#aabbcc'])
  })

  it('moves a color that was there to the front, with no repeats', () => {
    expect(addRecentColor(['#111111', '#222222', '#333333'], '#333333')).toEqual([
      '#333333',
      '#111111',
      '#222222',
    ])
  })

  it('keeps only the last ones', () => {
    let list: string[] = []
    for (let i = 0; i < MAX_RECENT_COLORS + 4; i += 1) {
      list = addRecentColor(list, `#${String(i).padStart(2, '0')}0000`)
    }
    expect(list).toHaveLength(MAX_RECENT_COLORS)
    expect(list[0]).toBe(`#${String(MAX_RECENT_COLORS + 3).padStart(2, '0')}0000`)
  })

  it('leaves the list as it was for something that is not a color', () => {
    expect(addRecentColor(['#111111'], 'red')).toEqual(['#111111'])
  })

  it('does not change the list that comes in', () => {
    const list = ['#111111']
    addRecentColor(list, '#222222')
    expect(list).toEqual(['#111111'])
  })
})

describe('parseRecentColors', () => {
  it('keeps the colors and drops the rest', () => {
    expect(parseRecentColors(['#111111', 'red', 5, null, '#222222', '#111111', '#ABC'])).toEqual([
      '#111111',
      '#222222',
    ])
  })

  it('is empty for something that is not a list', () => {
    expect(parseRecentColors(null)).toEqual([])
    expect(parseRecentColors('#111111')).toEqual([])
    expect(parseRecentColors({})).toEqual([])
  })

  it('keeps no more than the limit', () => {
    const many = Array.from({ length: 20 }, (_, i) => `#${String(i).padStart(2, '0')}0000`)
    expect(parseRecentColors(many)).toHaveLength(MAX_RECENT_COLORS)
  })
})
