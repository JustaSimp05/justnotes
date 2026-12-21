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
      // Arabic says one note with a word, not a digit: its own test below covers that.
      if (code !== 'ar') expect(message(folder, { notes: 1, subfolders: 0 })).toContain('1')
    },
  )

  it('translates something: English is not a copy of Spanish', () => {
    expect(LABELS.en.newNote).not.toBe(LABELS.es.newNote)
  })

  it('writes the number of notes of a folder with the plural of each language', () => {
    const folder = {
      id: 'f',
      name: 'X',
      parentId: null,
      createdAt: 0,
      updatedAt: 0,
      deletedAt: null,
    }
    const russian = LABELS.ru.folderDialogs.deleteMessage
    expect(russian(folder, { notes: 1, subfolders: 0 })).toContain('1 заметка')
    expect(russian(folder, { notes: 3, subfolders: 0 })).toContain('3 заметки')
    expect(russian(folder, { notes: 5, subfolders: 0 })).toContain('5 заметок')
    expect(russian(folder, { notes: 0, subfolders: 5 })).toContain('5 вложенных папок')
    const french = LABELS.fr.folderDialogs.deleteMessage
    expect(french(folder, { notes: 2, subfolders: 1 })).toContain('2 notes et 1 sous-dossier')
    const portuguese = LABELS.pt.folderDialogs.deleteMessage
    expect(portuguese(folder, { notes: 1, subfolders: 2 })).toContain('1 nota e 2 subpastas')
  })

  it('translates each language: none is a copy of English', () => {
    for (const code of ['fr', 'pt', 'ru', 'zh', 'hi', 'ja', 'ar', 'ur'] as const) {
      expect(LABELS[code].newNote, code).not.toBe(LABELS.en.newNote)
      expect(LABELS[code].settings.title, code).not.toBe(LABELS.en.settings.title)
    }
  })

  it('uses the six plural forms of Arabic for the notes of a folder', () => {
    const folder = {
      id: 'f',
      name: 'X',
      parentId: null,
      createdAt: 0,
      updatedAt: 0,
      deletedAt: null,
    }
    const message = (notes: number) =>
      LABELS.ar.folderDialogs.deleteMessage(folder, { notes, subfolders: 0 })
    expect(message(1)).toContain('ملاحظة واحدة')
    expect(message(2)).toContain('ملاحظتان')
    expect(message(3)).toContain('3 ملاحظات')
    expect(message(11)).toContain('11 ملاحظة')
  })

  it('counts notes and subfolders in Chinese, Hindi and Japanese', () => {
    const folder = {
      id: 'f',
      name: 'X',
      parentId: null,
      createdAt: 0,
      updatedAt: 0,
      deletedAt: null,
    }
    expect(LABELS.zh.folderDialogs.deleteMessage(folder, { notes: 2, subfolders: 1 })).toContain(
      '2 条笔记和 1 个子文件夹',
    )
    expect(LABELS.hi.folderDialogs.deleteMessage(folder, { notes: 2, subfolders: 1 })).toContain(
      '2 नोट और 1 उप-फ़ोल्डर',
    )
    expect(LABELS.ja.folderDialogs.deleteMessage(folder, { notes: 2, subfolders: 1 })).toContain(
      '2件のノート、1個のサブフォルダ',
    )
  })
})
