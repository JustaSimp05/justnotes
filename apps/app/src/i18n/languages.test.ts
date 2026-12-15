import { describe, expect, it } from 'vitest'
import {
  FALLBACK_LANGUAGE,
  LANGUAGES,
  isLanguageChoice,
  languageDirection,
  languageTag,
  resolveLanguage,
} from './languages'

describe('LANGUAGES', () => {
  it('has each language once, with its name written in that language', () => {
    const codes = LANGUAGES.map((language) => language.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(LANGUAGES.find((language) => language.code === 'es')?.name).toBe('Español')
    expect(LANGUAGES.every((language) => language.name.length > 0)).toBe(true)
  })

  it('has the fallback language', () => {
    expect(LANGUAGES.map((language) => language.code)).toContain(FALLBACK_LANGUAGE)
  })
})

describe('isLanguageChoice', () => {
  it('accepts "system" and the languages of the app, and nothing else', () => {
    expect(isLanguageChoice('system')).toBe(true)
    expect(isLanguageChoice('en')).toBe(true)
    expect(isLanguageChoice('xx')).toBe(false)
    expect(isLanguageChoice(3)).toBe(false)
  })
})

describe('languageDirection', () => {
  it('writes Spanish and English from left to right', () => {
    expect(languageDirection('es')).toBe('ltr')
    expect(languageDirection('en')).toBe('ltr')
  })

  it('writes Arabic and Urdu from right to left', () => {
    expect(languageDirection('ar')).toBe('rtl')
    expect(languageDirection('ur')).toBe('rtl')
  })
})

describe('resolveLanguage', () => {
  it('uses the language that was chosen', () => {
    expect(resolveLanguage('es', ['en-US'])).toBe('es')
  })

  it('follows the first language of the device that the app has', () => {
    expect(resolveLanguage('system', ['xx', 'es-MX', 'en'])).toBe('es')
  })

  it('finds the languages that the app added', () => {
    expect(resolveLanguage('system', ['fr-CA'])).toBe('fr')
    expect(resolveLanguage('system', ['pt-BR'])).toBe('pt')
    expect(resolveLanguage('system', ['ru-RU'])).toBe('ru')
  })

  it('finds Arabic and Urdu', () => {
    expect(resolveLanguage('system', ['ar-EG'])).toBe('ar')
    expect(resolveLanguage('system', ['ur-PK'])).toBe('ur')
  })

  it('finds Chinese, Hindi and Japanese', () => {
    expect(resolveLanguage('system', ['zh-CN'])).toBe('zh')
    expect(resolveLanguage('system', ['zh-TW'])).toBe('zh')
    expect(resolveLanguage('system', ['hi-IN'])).toBe('hi')
    expect(resolveLanguage('system', ['ja-JP'])).toBe('ja')
  })

  it('counts a regional tag as its main language, in any case', () => {
    expect(resolveLanguage('system', ['EN-gb'])).toBe('en')
  })

  it('falls back when the device has none of the languages', () => {
    expect(resolveLanguage('system', ['xx', 'yy-ZZ'])).toBe(FALLBACK_LANGUAGE)
    expect(resolveLanguage('system', [])).toBe(FALLBACK_LANGUAGE)
  })
})

describe('languageTag', () => {
  it('is the code, unless the language needs a longer tag for its fonts', () => {
    expect(languageTag('es')).toBe('es')
    expect(languageTag('ja')).toBe('ja')
    expect(languageTag('zh')).toBe('zh-Hans')
  })
})
