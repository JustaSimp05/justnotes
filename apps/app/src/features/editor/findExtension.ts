import { Extension } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import type { Node as ProseNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

// Looking for words inside the open note. The matches are only painted over the text: nothing of
// the note changes until the user asks to replace.

export type FindMatch = { from: number; to: number }
export type FindState = { query: string; matches: FindMatch[]; index: number }

// Stands for what is not text inside a line (a formula, a picture, a line break), so a match never
// goes across it.
const NOT_TEXT = '\uFFFC'

// Capitals and the accents of latin letters do not count. Every character stays one character, so
// the places found in the folded text are the places of the note.
function fold(text: string): string {
  let folded = ''
  for (let i = 0; i < text.length; i += 1) {
    const plain = text[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    folded += plain.length === 1 ? plain : text[i]
  }
  return folded
}

export function findMatches(doc: ProseNode, query: string): FindMatch[] {
  const wanted = fold(query.normalize('NFC'))
  if (wanted === '') return []
  const matches: FindMatch[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    let line = ''
    node.forEach((child) => {
      line += child.isText ? (child.text ?? '') : NOT_TEXT.repeat(child.nodeSize)
    })
    const folded = fold(line)
    for (
      let at = folded.indexOf(wanted);
      at !== -1;
      at = folded.indexOf(wanted, at + wanted.length)
    ) {
      // One step to get inside the block.
      matches.push({ from: pos + 1 + at, to: pos + 1 + at + wanted.length })
    }
    return false
  })
  return matches
}

const key = new PluginKey<FindState>('findInNote')
const EMPTY: FindState = { query: '', matches: [], index: 0 }

type Meta = { query?: string; index?: number }

function next(tr: Transaction, state: FindState): FindState {
  const meta = tr.getMeta(key) as Meta | undefined
  if (!meta && !tr.docChanged) return state
  const query = meta?.query ?? state.query
  const matches = findMatches(tr.doc, query)
  let index = meta?.index ?? state.index
  // A new search starts at the first match after the cursor.
  if (meta?.query !== undefined && meta.index === undefined) {
    index = Math.max(
      0,
      matches.findIndex((match) => match.from >= tr.selection.from),
    )
  }
  return { query, matches, index: matches.length ? Math.min(index, matches.length - 1) : 0 }
}

export function findState(state: EditorState): FindState {
  return key.getState(state) ?? EMPTY
}

export const FindInNote = Extension.create({
  name: 'findInNote',
  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key,
        state: { init: () => EMPTY, apply: next },
        props: {
          decorations(state) {
            const { matches, index } = findState(state)
            return DecorationSet.create(
              state.doc,
              matches.map((match, i) =>
                Decoration.inline(match.from, match.to, {
                  class: i === index ? 'find-match find-match-current' : 'find-match',
                }),
              ),
            )
          },
        },
      }),
    ]
  },
})

// Brings the current match into view, without taking the focus out of the search box.
function show(editor: Editor) {
  const { matches, index } = findState(editor.state)
  const match = matches[index]
  if (!match) return
  editor.view.dispatch(
    editor.state.tr.setSelection(TextSelection.create(editor.state.doc, match.from, match.to)),
  )
  editor.view.dom.querySelector('.find-match-current')?.scrollIntoView?.({ block: 'center' })
}

export function searchNote(editor: Editor, query: string) {
  editor.view.dispatch(editor.state.tr.setMeta(key, { query } satisfies Meta))
  show(editor)
}

// Goes to the next match (1) or the one before (-1), around the ends.
export function stepMatch(editor: Editor, step: 1 | -1) {
  const { matches, index } = findState(editor.state)
  if (matches.length === 0) return
  const to = (index + step + matches.length) % matches.length
  editor.view.dispatch(editor.state.tr.setMeta(key, { index: to } satisfies Meta))
  show(editor)
}

export function replaceMatch(editor: Editor, replacement: string) {
  const { matches, index } = findState(editor.state)
  const match = matches[index]
  if (!match) return
  const tr = editor.state.tr.insertText(replacement, match.from, match.to)
  // Goes on after what was just written, also when it contains the words searched for.
  const after = match.from + replacement.length
  const following = findMatches(tr.doc, findState(editor.state).query).findIndex(
    (other) => other.from >= after,
  )
  editor.view.dispatch(tr.setMeta(key, { index: Math.max(0, following) } satisfies Meta))
  show(editor)
}

// All of them in one step, so one undo brings everything back.
export function replaceAllMatches(editor: Editor, replacement: string) {
  const { matches } = findState(editor.state)
  if (matches.length === 0) return
  const tr = editor.state.tr
  // From the last to the first, so the places of the ones still to do do not move.
  for (const match of [...matches].reverse()) tr.insertText(replacement, match.from, match.to)
  editor.view.dispatch(tr)
}
