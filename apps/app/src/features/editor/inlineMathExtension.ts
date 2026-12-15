import { InlineMath } from '@tiptap/extension-mathematics'
import { InputRule, PasteRule } from '@tiptap/react'
import { findPastedInlineMath, findTypedInlineMath } from './mathSyntax'

// The inline formula of TipTap, but typed and pasted with single dollar signs:
// typing $x^2$ or pasting text with $x^2$ or \(x^2\) turns it into a formula.
export const InlineMathWithDollars = InlineMath.extend({
  addInputRules() {
    return [
      new InputRule({
        find: findTypedInlineMath,
        handler: ({ state, range, match }) => {
          const latex = match.data?.latex
          if (typeof latex !== 'string') return null
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }))
        },
      }),
    ]
  },
  addPasteRules() {
    return [
      // It changes state.tr directly (and not a separate chain), so TipTap keeps the
      // positions of the next formulas in the same text correct.
      new PasteRule({
        find: findPastedInlineMath,
        handler: ({ state, range, match }) => {
          const latex = match.data?.latex
          if (typeof latex !== 'string') return null
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }))
        },
      }),
    ]
  },
})
