import { InlineMath } from '@tiptap/extension-mathematics'
import { InputRule } from '@tiptap/react'
import { findTypedInlineMath } from './mathSyntax'

// The inline formula of TipTap, but typed with single dollar signs:
// typing $x^2$ turns it into a formula. Pasting is handled by MathPaste.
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
})
