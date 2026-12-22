import { describe, expect, it } from 'vitest'
import {
  ACCENT_CHOICES,
  DEFAULT_SETTINGS,
  parseStoredSettings,
  RESTORE_POINTS_KEEP_CHOICES,
  resolveSettings,
  withSetting,
} from './settings'

describe('parseStoredSettings', () => {
  it('reads a saved setting', () => {
    const text = JSON.stringify({ theme: { value: 'dark', updatedAt: 5 } })
    expect(parseStoredSettings(text)).toEqual({ theme: { value: 'dark', updatedAt: 5 } })
  })

  it.each([
    ['nothing saved', null],
    ['text that is not JSON', '{oops'],
    ['a list', '[]'],
    ['a number', '7'],
    ['an unknown theme', JSON.stringify({ theme: { value: 'pink', updatedAt: 1 } })],
    ['a theme without a time', JSON.stringify({ theme: { value: 'dark' } })],
    [
      'shortcuts that are not text',
      JSON.stringify({ shortcuts: { value: { bold: 7 }, updatedAt: 1 } }),
    ],
    ['an unknown language', JSON.stringify({ language: { value: 'xx', updatedAt: 1 } })],
    ['an unknown accent', JSON.stringify({ accent: { value: 'yellow', updatedAt: 1 } })],
    ['an unknown text size', JSON.stringify({ textSize: { value: 'huge', updatedAt: 1 } })],
    ['an unknown editor font', JSON.stringify({ editorFont: { value: 'comic', updatedAt: 1 } })],
    ['an unknown editor width', JSON.stringify({ editorWidth: { value: 'huge', updatedAt: 1 } })],
    [
      'an unknown interface size',
      JSON.stringify({ interfaceSize: { value: 'tiny', updatedAt: 1 } }),
    ],
    ['an unknown motion', JSON.stringify({ motion: { value: 'maybe', updatedAt: 1 } })],
    ['an unknown note order', JSON.stringify({ noteSort: { value: 'random', updatedAt: 1 } })],
    ['an unknown list layout', JSON.stringify({ noteListView: { value: 'grid', updatedAt: 1 } })],
    ['a theme that is not an object', JSON.stringify({ theme: 'dark' })],
    [
      'restore points that are not on or off',
      JSON.stringify({ restorePointsOn: { value: 'yes', updatedAt: 1 } }),
    ],
    [
      'a number of restore points that is not offered',
      JSON.stringify({ restorePointsKeep: { value: 5, updatedAt: 1 } }),
    ],
    [
      'a number of restore points that is written as text',
      JSON.stringify({ restorePointsKeep: { value: '7', updatedAt: 1 } }),
    ],
    [
      'an unknown time between restore points',
      JSON.stringify({ restorePointsEvery: { value: 'hour', updatedAt: 1 } }),
    ],
    [
      'colors that are not a list',
      JSON.stringify({ recentColors: { value: '#111111', updatedAt: 1 } }),
    ],
    [
      'a list with something that is not a color',
      JSON.stringify({ recentColors: { value: ['#111111', 'red'], updatedAt: 1 } }),
    ],
  ])('ignores %s', (_name, text) => {
    expect(parseStoredSettings(text)).toEqual({})
  })

  it('reads the text size', () => {
    const text = JSON.stringify({ textSize: { value: 'large', updatedAt: 8 } })
    expect(parseStoredSettings(text)).toEqual({ textSize: { value: 'large', updatedAt: 8 } })
  })

  it('reads the editor font and width', () => {
    const text = JSON.stringify({
      editorFont: { value: 'serif', updatedAt: 3 },
      editorWidth: { value: 'narrow', updatedAt: 4 },
    })
    expect(parseStoredSettings(text)).toEqual({
      editorFont: { value: 'serif', updatedAt: 3 },
      editorWidth: { value: 'narrow', updatedAt: 4 },
    })
  })

  it('reads the size of the interface and the motion', () => {
    const text = JSON.stringify({
      interfaceSize: { value: 'xlarge', updatedAt: 7 },
      motion: { value: 'reduced', updatedAt: 8 },
    })
    expect(parseStoredSettings(text)).toEqual({
      interfaceSize: { value: 'xlarge', updatedAt: 7 },
      motion: { value: 'reduced', updatedAt: 8 },
    })
  })

  it('reads the order and the layout of the list of notes', () => {
    const text = JSON.stringify({
      noteSort: { value: 'title', updatedAt: 5 },
      noteListView: { value: 'preview', updatedAt: 6 },
    })
    expect(parseStoredSettings(text)).toEqual({
      noteSort: { value: 'title', updatedAt: 5 },
      noteListView: { value: 'preview', updatedAt: 6 },
    })
  })

  it('ignores settings it does not know', () => {
    const text = JSON.stringify({ colour: { value: 'x', updatedAt: 1 } })
    expect(parseStoredSettings(text)).toEqual({})
  })
})

describe('resolveSettings', () => {
  it('uses the defaults when nothing was changed', () => {
    expect(resolveSettings({})).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.theme).toBe('system')
    expect(DEFAULT_SETTINGS.textSize).toBe('normal')
    expect(DEFAULT_SETTINGS.accent).toBe('red')
    expect(DEFAULT_SETTINGS.language).toBe('es')
    // The editor looks as it always did until the user changes it.
    expect(DEFAULT_SETTINGS.editorFont).toBe('sans')
    expect(DEFAULT_SETTINGS.editorWidth).toBe('wide')
    // The size is the usual one, and the motion follows the device.
    expect(DEFAULT_SETTINGS.interfaceSize).toBe('normal')
    expect(DEFAULT_SETTINGS.motion).toBe('system')
    // The list is as it always was: the last edited first, with only the title.
    expect(DEFAULT_SETTINGS.noteSort).toBe('edited')
    expect(DEFAULT_SETTINGS.noteListView).toBe('title')
  })

  it('uses the saved value over the default', () => {
    expect(resolveSettings({ theme: { value: 'light', updatedAt: 1 } }).theme).toBe('light')
  })
})

describe('withSetting', () => {
  it('stores the value with the time of the change and keeps the original untouched', () => {
    const before = {}
    const after = withSetting(before, 'theme', 'dark', 42)
    expect(after).toEqual({ theme: { value: 'dark', updatedAt: 42 } })
    expect(before).toEqual({})
  })
})

describe('ACCENT_CHOICES', () => {
  it('has red as the default and never has yellow, which is for conflicts', () => {
    expect(ACCENT_CHOICES).toContain(DEFAULT_SETTINGS.accent)
    expect(ACCENT_CHOICES).not.toContain('yellow' as never)
  })

  it('reads a saved accent', () => {
    const text = JSON.stringify({ accent: { value: 'violet', updatedAt: 2 } })
    expect(parseStoredSettings(text)).toEqual({ accent: { value: 'violet', updatedAt: 2 } })
  })
})

describe('language setting', () => {
  it('reads a saved language, or "system"', () => {
    const language = JSON.stringify({ language: { value: 'en', updatedAt: 3 } })
    expect(parseStoredSettings(language)).toEqual({ language: { value: 'en', updatedAt: 3 } })
    const system = JSON.stringify({ language: { value: 'system', updatedAt: 4 } })
    expect(parseStoredSettings(system)).toEqual({ language: { value: 'system', updatedAt: 4 } })
  })
})

describe('the recent colors', () => {
  it('are empty until the user chooses one', () => {
    expect(DEFAULT_SETTINGS.recentColors).toEqual([])
    expect(resolveSettings({}).recentColors).toEqual([])
  })

  it('are read, and kept in the order they were saved', () => {
    const text = JSON.stringify({ recentColors: { value: ['#222222', '#111111'], updatedAt: 4 } })
    expect(parseStoredSettings(text)).toEqual({
      recentColors: { value: ['#222222', '#111111'], updatedAt: 4 },
    })
    expect(resolveSettings(parseStoredSettings(text)).recentColors).toEqual(['#222222', '#111111'])
  })
})

describe('the restore points', () => {
  it('are made by themselves by default: on, the last 7, once a day', () => {
    expect(DEFAULT_SETTINGS.restorePointsOn).toBe(true)
    expect(DEFAULT_SETTINGS.restorePointsKeep).toBe(7)
    expect(DEFAULT_SETTINGS.restorePointsEvery).toBe('day')
    expect(resolveSettings({})).toMatchObject({
      restorePointsOn: true,
      restorePointsKeep: 7,
      restorePointsEvery: 'day',
    })
  })

  it('can be turned off, and the choice is read back as it was saved', () => {
    const text = JSON.stringify({
      restorePointsOn: { value: false, updatedAt: 2 },
      restorePointsKeep: { value: 30, updatedAt: 3 },
      restorePointsEvery: { value: 'week', updatedAt: 4 },
    })
    expect(parseStoredSettings(text)).toEqual({
      restorePointsOn: { value: false, updatedAt: 2 },
      restorePointsKeep: { value: 30, updatedAt: 3 },
      restorePointsEvery: { value: 'week', updatedAt: 4 },
    })
    expect(resolveSettings(parseStoredSettings(text))).toMatchObject({
      restorePointsOn: false,
      restorePointsKeep: 30,
      restorePointsEvery: 'week',
    })
  })

  it('keep the other settings when one changes', () => {
    const stored = withSetting({}, 'theme', 'dark', 1)
    expect(withSetting(stored, 'restorePointsOn', false, 2)).toEqual({
      theme: { value: 'dark', updatedAt: 1 },
      restorePointsOn: { value: false, updatedAt: 2 },
    })
  })

  it('offer 3, 7, 14 and 30 points to keep', () => {
    expect([...RESTORE_POINTS_KEEP_CHOICES]).toEqual([3, 7, 14, 30])
  })
})
