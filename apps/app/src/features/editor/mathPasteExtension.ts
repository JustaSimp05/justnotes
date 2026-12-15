import { Fragment, Slice } from '@tiptap/pm/model'
import type { Schema } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Extension } from '@tiptap/react'
import type { JSONContent } from '@tiptap/react'
import { parseMarkdownText } from './markdownPaste'
import { convertMathHtml, parseMathText } from './mathPaste'

function sliceOf(schema: Schema, blocks: JSONContent[]): Slice {
  return Slice.maxOpen(Fragment.from(blocks.map((block) => schema.nodeFromJSON(block))))
}

// Makes pasted formulas real formulas, whether they come as text or as a copied page, and
// turns pasted markdown (headings, bold, lists...) into formatted text.
export const MathPaste = Extension.create({
  name: 'mathPaste',

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin({
        key: new PluginKey('mathPaste'),
        props: {
          transformPastedHTML: (html) => convertMathHtml(html),
          clipboardTextParser: (text, _context, plain, view) => {
            const schema = view.state.schema
            // Pasting without formatting (Ctrl+Shift+V) keeps the markdown signs as they are.
            const parse = plain ? undefined : editor.markdown?.parse.bind(editor.markdown)
            if (parse) {
              const markdown = parseMarkdownText(text, parse)
              if (markdown) {
                try {
                  return sliceOf(schema, markdown)
                } catch {
                  // The content does not fit the editor: paste the text in the other way.
                }
              }
            }
            const blocks = parseMathText(text)
            // ProseMirror treats an empty answer as "not handled" and pastes in the usual way.
            if (!blocks) return null as unknown as Slice
            return sliceOf(schema, blocks)
          },
        },
      }),
    ]
  },
})
