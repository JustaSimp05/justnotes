// The languages of the app. The name of each one is written in that language, so a person who
// cannot read the current language can still find their own.

export type TextDirection = 'ltr' | 'rtl'

// htmlLang is the tag for the lang attribute of the page, when it needs more than the code: the
// browser picks the fonts of the language from it.
export const LANGUAGES = [
  { code: 'es', name: 'Español', direction: 'ltr' },
  { code: 'en', name: 'English', direction: 'ltr' },
  { code: 'fr', name: 'Français', direction: 'ltr' },
  { code: 'pt', name: 'Português', direction: 'ltr' },
  { code: 'ru', name: 'Русский', direction: 'ltr' },
  { code: 'zh', name: '简体中文', direction: 'ltr', htmlLang: 'zh-Hans' },
  { code: 'hi', name: 'हिन्दी', direction: 'ltr' },
  { code: 'ja', name: '日本語', direction: 'ltr' },
  { code: 'ar', name: 'العربية', direction: 'rtl' },
  { code: 'ur', name: 'اردو', direction: 'rtl' },
] as const satisfies readonly {
  code: string
  name: string
  direction: TextDirection
  htmlLang?: string
}[]

export type LanguageCode = (typeof LANGUAGES)[number]['code']

// "system" follows the languages of the device.
export type LanguageChoice = 'system' | LanguageCode

export const LANGUAGE_CODES: readonly LanguageCode[] = LANGUAGES.map((language) => language.code)

// The language that is used when the device has none of the languages of the app.
export const FALLBACK_LANGUAGE: LanguageCode = 'en'

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGE_CODES.some((code) => code === value)
}

export function isLanguageChoice(value: unknown): value is LanguageChoice {
  return value === 'system' || isLanguageCode(value)
}

// The value of the lang attribute of the page for a language.
export function languageTag(code: LanguageCode): string {
  const language: { code: string; htmlLang?: string } | undefined = LANGUAGES.find(
    (item) => item.code === code,
  )
  return language?.htmlLang ?? code
}

export function languageDirection(code: LanguageCode): TextDirection {
  return LANGUAGES.find((language) => language.code === code)?.direction ?? 'ltr'
}

// The language to use. For "system" it is the first language of the device that the app has;
// a regional tag such as "zh-CN" or "pt-BR" counts as its main language.
export function resolveLanguage(
  choice: LanguageChoice,
  deviceLanguages: readonly string[],
): LanguageCode {
  if (choice !== 'system') return choice
  for (const tag of deviceLanguages) {
    const main = tag.toLowerCase().split('-')[0]
    if (isLanguageCode(main)) return main
  }
  return FALLBACK_LANGUAGE
}
