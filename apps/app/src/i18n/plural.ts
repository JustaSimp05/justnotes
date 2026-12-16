// The word for a number of things. Languages have different plural rules: in Russian
// "1 заметка", "2 заметки" and "5 заметок" are three different forms.
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }

export function pluralForm(language: string, count: number, forms: PluralForms): string {
  const rule = new Intl.PluralRules(language).select(count)
  return `${count} ${forms[rule] ?? forms.other}`
}
