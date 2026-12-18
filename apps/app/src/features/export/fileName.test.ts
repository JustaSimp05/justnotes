import { describe, expect, it } from 'vitest'
import { exportFileBase, pictureExtension } from './fileName'

describe('exportFileBase', () => {
  it('keeps a normal title as it is, with its accents and spaces', () => {
    expect(exportFileBase('Lista de compras: año nuevo')).toBe('Lista de compras- año nuevo')
    expect(exportFileBase('Ideas 日本語')).toBe('Ideas 日本語')
  })

  it('replaces the characters that a file name cannot have', () => {
    expect(exportFileBase('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j')
    expect(exportFileBase('line\none\ttab')).toBe('line one tab')
  })

  it('removes dots and spaces at the ends', () => {
    expect(exportFileBase('  ..hidden. . ')).toBe('hidden')
  })

  it('gives a name to a note without title', () => {
    expect(exportFileBase('')).toBe('note')
    expect(exportFileBase('  ...  ')).toBe('note')
    expect(exportFileBase('', 'nota')).toBe('nota')
  })

  it('avoids the names that Windows keeps for itself', () => {
    expect(exportFileBase('CON')).toBe('CON-')
    expect(exportFileBase('lpt1')).toBe('lpt1-')
    expect(exportFileBase('console')).toBe('console')
  })

  it('cuts a very long title without breaking a letter in half', () => {
    const name = exportFileBase('😀'.repeat(200))
    expect(Array.from(name)).toHaveLength(80)
    expect(name).toBe('😀'.repeat(80))
  })
})

describe('pictureExtension', () => {
  it('knows the usual types and falls back to bin', () => {
    expect(pictureExtension('image/png')).toBe('png')
    expect(pictureExtension('image/JPEG')).toBe('jpg')
    expect(pictureExtension('image/svg+xml')).toBe('svg')
    expect(pictureExtension('application/x-unknown')).toBe('bin')
  })
})
