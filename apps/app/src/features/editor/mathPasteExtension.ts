import { Fragment, Slice } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Extension } from '@tiptap/react'
import { convertMathHtml, parseMathText } from './mathPaste'

// Makes pasted formulas real formulas, whether they come as text or as a copied page.
export const MathPaste = Extension.create({
  name: 'mathPaste',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('mathPaste'),
        props: {
          transformPastedHTML: (html) => convertMathHtml(html),
          clipboardTextParser: (text, _context, _plain, view) => {
            const blocks = parseMathText(text)
            // ProseMirror treats an empty answer as "not handled" and pastes in the usual way.
            if (!blocks) return null as unknown as Slice
            const nodes = blocks.map((block) => view.state.schema.nodeFromJSON(block))
            return Slice.maxOpen(Fragment.from(nodes))
          },
        },
      }),
    ]
  },
})
