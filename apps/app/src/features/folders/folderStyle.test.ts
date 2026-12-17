import { describe, expect, it } from 'vitest'
import { FOLDER_COLORS, getFolderColor, getFolderInitial } from './folderStyle'

describe('FOLDER_COLORS', () => {
  it('has unique keys and valid hex colors', () => {
    const keys = FOLDER_COLORS.map((color) => color.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const color of FOLDER_COLORS) {
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('leaves yellow out because it is reserved for sync conflicts', () => {
    const keys = FOLDER_COLORS.map((color) => color.key)
    expect(keys).not.toContain('yellow')
    expect(keys).not.toContain('amber')
  })
})

describe('getFolderColor', () => {
  it('returns the chosen color', () => {
    expect(getFolderColor({ id: 'a', color: 'blue' }).key).toBe('blue')
  })

  it('picks the same color for the same folder when none was chosen', () => {
    expect(getFolderColor({ id: 'folder-1' })).toEqual(getFolderColor({ id: 'folder-1' }))
  })

  it('ignores a color that is not in the palette', () => {
    const color = getFolderColor({ id: 'a', color: 'yellow' })
    expect(FOLDER_COLORS).toContainEqual(color)
    expect(color.key).not.toBe('yellow')
  })

  it('spreads folders over several colors', () => {
    const ids = Array.from({ length: 24 }, (_, index) => `folder-${index}`)
    const used = new Set(ids.map((id) => getFolderColor({ id }).key))
    expect(used.size).toBeGreaterThan(3)
  })
})

describe('getFolderInitial', () => {
  it('uses the first letter in upper case', () => {
    expect(getFolderInitial('work')).toBe('W')
  })

  it('skips leading spaces and keeps accents', () => {
    expect(getFolderInitial('  ñandú')).toBe('Ñ')
  })

  it('keeps an emoji as one character', () => {
    expect(getFolderInitial('🙂 Fun')).toBe('🙂')
  })

  it('uses a dot for an empty name', () => {
    expect(getFolderInitial('   ')).toBe('•')
  })
})

describe('getFolderColor with any color', () => {
  it('uses a hex as it is, with the hex as its key', () => {
    expect(getFolderColor({ id: 'a', color: '#c580bb' })).toEqual({
      key: '#c580bb',
      hex: '#c580bb',
    })
  })

  it('does not take a hex that is not in the form that is stored', () => {
    const automatic = getFolderColor({ id: 'a' })
    expect(getFolderColor({ id: 'a', color: '#ABC' })).toEqual(automatic)
    expect(getFolderColor({ id: 'a', color: 'c580bb' })).toEqual(automatic)
  })

  it('still understands the names of the colors that folders had before', () => {
    expect(getFolderColor({ id: 'a', color: 'blue' })).toEqual({ key: 'blue', hex: '#2563eb' })
  })
})
