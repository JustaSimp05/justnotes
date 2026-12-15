// The languages of the app. The name of each one is written in that language, so a person who
// cannot read the current language can still find their own.

export type TextDirection = 'ltr' | 'rtl'

export const LANGUAGES = [
  { code: 'es', name: 'Español', direction: 'ltr' },
  { code: 'en', name: 'English', direction: 'ltr' },
  { code: 'fr', name: 'Français', direction: 'ltr' },
  { code: 'pt', name: 'Português', direction: 'ltr' },
  { code: 'ru', name: 'Русский', direction: 'ltr' },
] as const satisfies readonly { code: string; name: string; direction: TextDirection }[]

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
