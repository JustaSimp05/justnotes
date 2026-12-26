import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { CODE_LANGUAGES, PLAIN_CODE } from './codeLanguages'

export type CodeLanguageLabels = {
  // Name of the list of languages.
  label: string
  // The language is guessed from the code.
  auto: string
  // No colors.
  plain: string
}

// Shown while the cursor is in a block of code, to say what language it is written in.
export function CodeLanguageBar({
  editor,
  labels,
}: {
  editor: Editor
  labels: CodeLanguageLabels
}) {
  const language = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current.isActive('codeBlock')
        ? ((current.getAttributes('codeBlock').language as string | null) ?? '')
        : null,
  })
  if (language === null) return null
  // A language written in pasted markdown that is not in the list is still shown as it is.
  const unknown =
    language !== '' &&
    language !== PLAIN_CODE &&
    !CODE_LANGUAGES.some((item) => item.id === language)

  return (
    <label className="flex items-center gap-2 px-3 pt-2 text-xs text-ink-muted">
      {labels.label}
      <select
        value={language}
        onChange={(event) =>
          editor
            .chain()
            .focus()
            .updateAttributes('codeBlock', { language: event.target.value || null })
            .run()
        }
        className="rounded-md border border-line bg-surface px-2 py-1 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        <option value="">{labels.auto}</option>
        <option value={PLAIN_CODE}>{labels.plain}</option>
        {CODE_LANGUAGES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
        {unknown ? <option value={language}>{language}</option> : null}
      </select>
    </label>
  )
}
