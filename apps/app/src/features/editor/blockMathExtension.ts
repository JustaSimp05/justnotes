import { BlockMath } from '@tiptap/extension-mathematics'
import { InputRule } from '@tiptap/react'
import { findTypedBlockMath } from './mathSyntax'

// The block formula of TipTap, but typed with two dollar signs: typing $$x^2$$ or \[x^2\]
// on its own line turns that line into a formula in its own block.
export const BlockMathWithDollars = BlockMath.extend({
  addInputRules() {
    return [
      new InputRule({
        find: findTypedBlockMath,
        handler: ({ state, range, match }) => {
          const latex = match.data?.latex
          if (typeof latex !== 'string') return null
          const { tr } = state
          const node = this.type.create({ latex })
          const $from = state.doc.resolve(range.from)
          const coversLine =
            $from.depth > 0 &&
            $from.parent.isTextblock &&
            range.from === $from.start() &&
            range.to === $from.end() &&
            $from.node(-1).canReplaceWith($from.index(-1), $from.indexAfter(-1), this.type)
          if (coversLine) {
            tr.replaceWith($from.before(), $from.after(), node)
          } else {
            tr.replaceRangeWith(range.from, range.to, node)
          }
        },
      }),
    ]
  },
})
