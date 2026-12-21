import { describe, expect, it } from 'vitest'
import { ar } from './ar'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { hi } from './hi'
import { ja } from './ja'
import { pt } from './pt'
import { ru } from './ru'
import { ur } from './ur'
import { zh } from './zh'

const languages = { es, en, fr, pt, ru, zh, hi, ja, ar, ur }

function strings(value: unknown, path: string, found: [string, string][]): [string, string][] {
  if (typeof value === 'string') found.push([path, value])
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) strings(child, `${path}.${key}`, found)
  }
  return found
}

describe('the texts of every language', () => {
  it.each(Object.entries(languages))(
    '%s has no escape sequence written out as text',
    (_, labels) => {
      const broken = strings(labels, 'labels', []).filter(([, text]) =>
        /\\u[0-9a-f]{4}/i.test(text),
      )
      expect(broken).toEqual([])
    },
  )
})

describe('the contents of a restore point', () => {
  const one = { notes: 1, folders: 1, tags: 1, schedules: 1, subjects: 0 }
  const many = { notes: 5, folders: 5, tags: 5, schedules: 5, subjects: 0 }
  const contents = (labels: typeof es, counts: typeof one) =>
    labels.settings.backup.restorePoints.contents(counts)

  it('uses the singular for one of each', () => {
    expect(contents(es, one)).toBe('1 nota, 1 carpeta, 1 etiqueta, 1 horario')
    expect(contents(en, one)).toBe('1 note, 1 folder, 1 tag, 1 schedule')
    expect(contents(fr, one)).toBe('1 note, 1 dossier, 1 étiquette, 1 emploi du temps')
    expect(contents(pt, one)).toBe('1 nota, 1 pasta, 1 etiqueta, 1 horário')
    expect(contents(hi, one)).toContain('1 समय-सारणी')
    expect(contents(hi, one)).not.toContain('समय-सारणियाँ')
    expect(contents(ar, one)).toBe('ملاحظة واحدة، مجلد واحد، وسم واحد، جدول واحد')
  })

  it('uses the plural for several', () => {
    expect(contents(es, many)).toBe('5 notas, 5 carpetas, 5 etiquetas, 5 horarios')
    expect(contents(en, many)).toBe('5 notes, 5 folders, 5 tags, 5 schedules')
    expect(contents(fr, many)).toBe('5 notes, 5 dossiers, 5 étiquettes, 5 emplois du temps')
    expect(contents(pt, many)).toBe('5 notas, 5 pastas, 5 etiquetas, 5 horários')
    expect(contents(ar, many)).toBe('5 ملاحظات، 5 مجلدات، 5 وسوم، 5 جداول')
  })

  it('says two in Arabic with the dual', () => {
    const two = { notes: 2, folders: 2, tags: 2, schedules: 2, subjects: 0 }
    expect(contents(ar, two)).toBe('ملاحظتان، مجلدان، وسمان، جدولان')
  })
})

describe('Arabic folder messages', () => {
  const folder = {
    id: 'f',
    name: 'Work',
    parentId: null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
  }

  it('puts the dual in the genitive after "على"', () => {
    const text = ar.folderDialogs.contentMessage(
      folder,
      { notes: 2, folders: 2, folderIds: [] },
      false,
    )
    expect(text).toContain('على ملاحظتين ومجلدين فرعيين')
  })
})
