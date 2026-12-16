import { Fragment, Slice } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Extension } from '@tiptap/react'
import { looksLikeMarkdown } from './markdownPaste'

// The editor turns *text*, **text**, _text_ and __text__ into italic and bold while the user
// types. The rules it comes with also accept text that starts or ends with a space, so
// "5 * 3 * 2" became "5 3 2" with " 3 " in italic. In markdown an opening mark followed by a space
// (or a closing mark that follows one) is not emphasis, so those cases are left as typed.

type Emphasis = {
  // What the rules of the editor accept: the mark, anything but marks, and the mark again.
  loose: RegExp
  // What markdown accepts: the text inside starts and ends with something that is not a space.
  strict: RegExp
}

const EMPHASIS: Emphasis[] = [
  {
    loose: /(?:^|\s)(\*\*(?!\s+\*\*)((?:[^*]+))\*\*(?!\s+\*\*))$/,
    strict: /(?:^|\s)\*\*[^\s*](?:[^*]*[^\s*])?\*\*$/,
  },
  {
    loose: /(?:^|\s)(\*(?!\s+\*)((?:[^*]+))\*(?!\s+\*))$/,
    strict: /(?:^|\s)\*[^\s*](?:[^*]*[^\s*])?\*$/,
  },
  {
    loose: /(?:^|\s)(__(?!\s+__)((?:[^_]+))__(?!\s+__))$/,
    strict: /(?:^|\s)__[^\s_](?:[^_]*[^\s_])?__$/,
  },
  {
    loose: /(?:^|\s)(_(?!\s+_)((?:[^_]+))_(?!\s+_))$/,
    strict: /(?:^|\s)_[^\s_](?:[^_]*[^\s_])?_$/,
  },
]

// The same stretch of text the rules of the editor look at: the line before the cursor.
const LOOK_BACK = 500

// True when typing `text` would close a mark that the editor would turn into emphasis but
// markdown would not.
export function closesFalseEmphasis(before: string, text: string): boolean {
  if (text !== '*' && text !== '_') return false
  const candidate = before + text
  return EMPHASIS.some(({ loose, strict }) => loose.test(candidate) && !strict.test(candidate))
}

// True when some line of the text has a mark that the editor would turn into emphasis but
// markdown would not.
export function hasFalseEmphasis(text: string): boolean {
  return text
    .split(/\r?\n/)
    .some((line) =>
      [...line].some((char, index) => closesFalseEmphasis(line.slice(0, index), char)),
    )
}

export const PlainEmphasis = Extension.create({
  name: 'plainEmphasis',
  // Before the rules that make the italic and bold, so it can stop them.
  priority: 1000,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('plainEmphasis'),
        props: {
          // Pasted text with a mark that is not emphasis goes in as it is. It is put in without
          // being marked as a paste, which is what makes the editor look for emphasis in it.
          handlePaste(view, event) {
            const data = event.clipboardData
            if (!data || data.getData('text/html') !== '') return false
            const text = data.getData('text/plain')
            if (!hasFalseEmphasis(text) || looksLikeMarkdown(text)) return false
            const { schema, tr } = view.state
            const lines = text.split(/\r?\n/)
            if (lines.length === 1) {
              tr.insertText(text)
            } else {
              const paragraphs = lines.map((line) =>
                schema.nodes.paragraph.create(null, line === '' ? null : schema.text(line)),
              )
              tr.replaceSelection(Slice.maxOpen(Fragment.from(paragraphs)))
            }
            view.dispatch(tr.scrollIntoView())
            return true
          },
          handleTextInput(view, from, to, text) {
            const { $from } = view.state.selection
            if ($from.parent.type.spec.code) return false
            const offset = $from.parentOffset - (view.state.selection.from - from)
            const before = $from.parent.textBetween(
              Math.max(0, offset - LOOK_BACK),
              Math.max(0, offset),
              undefined,
              '￼',
            )
            if (!closesFalseEmphasis(before, text)) return false
            // The character goes in as it is, and the rules of the editor do not run.
            view.dispatch(view.state.tr.insertText(text, from, to))
            return true
          },
        },
      }),
    ]
  },
})
