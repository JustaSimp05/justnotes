import { describe, expect, it } from 'vitest'
import { LABELS } from './index'
import { LANGUAGES } from './languages'

// Every text of the app, with the path that leads to it. A function is a text that is built
// when it is shown (for example the message of a deleted folder).
function collect(value: unknown, path: string, into: Map<string, 'text' | 'function'>) {
  if (typeof value === 'string') into.set(path, 'text')
  else if (typeof value === 'function') into.set(path, 'function')
  else if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) collect(child, `${path}.${key}`, into)
  }
}

function shapeOf(code: keyof typeof LABELS) {
  const shape = new Map<string, 'text' | 'function'>()
  collect(LABELS[code], 'labels', shape)
  return shape
}

describe('LABELS', () => {
  it('has the texts of every language of the app', () => {
    expect(Object.keys(LABELS).sort()).toEqual(LANGUAGES.map((language) => language.code).sort())
  })

  const spanish = shapeOf('es')

  it.each(LANGUAGES.map((language) => language.code))(
    'has in %s every text that Spanish has, and no other',
    (code) => {
      const shape = shapeOf(code)
      expect([...shape.keys()].sort()).toEqual([...spanish.keys()].sort())
      for (const [path, kind] of shape) expect(kind, path).toBe(spanish.get(path))
    },
  )

  it.each(LANGUAGES.map((language) => language.code))('has no empty text in %s', (code) => {
    const empty: string[] = []
    const visit = (value: unknown, path: string) => {
      if (typeof value === 'string' && value.trim() === '') empty.push(path)
      else if (typeof value === 'object' && value !== null) {
        for (const [key, child] of Object.entries(value)) visit(child, `${path}.${key}`)
      }
    }
    visit(LABELS[code], 'labels')
    expect(empty).toEqual([])
  })

  it.each(LANGUAGES.map((language) => language.code))(
    'builds the message of a deleted folder in %s',
    (code) => {
      const folder = {
        id: 'f',
        name: 'Trip',
        parentId: null,
        createdAt: 0,
        updatedAt: 0,
        deletedAt: null,
      }
      const message = LABELS[code].folderDialogs.deleteMessage
      expect(message(folder, { notes: 0, subfolders: 0 })).toContain('Trip')
      expect(message(folder, { notes: 2, subfolders: 1 })).toContain('Trip')
      expect(message(folder, { notes: 1, subfolders: 0 })).toContain('1')
    },
  )

  it('translates something: English is not a copy of Spanish', () => {
    expect(LABELS.en.newNote).not.toBe(LABELS.es.newNote)
  })
})
