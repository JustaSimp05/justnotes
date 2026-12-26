import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import StarterKit from '@tiptap/starter-kit'
import type { Extensions } from '@tiptap/react'
import { common, createLowlight } from 'lowlight'
import { BlockMathWithDollars } from './blockMathExtension'
import { NoteImageNode } from './imageExtension'
import type { ImageLabels } from './imageExtension'
import { InlineMathWithDollars } from './inlineMathExtension'
import { NoteTable, NoteTableCell, NoteTableHeader } from './tableExtension'

const lowlight = createLowlight(common)

export type ContentExtensionOptions = {
  imageLabels: ImageLabels
  // A click on a formula, to edit it. Without them the formulas are only shown.
  onInlineMathClick?: (node: ProseMirrorNode, pos: number) => void
  onBlockMathClick?: (node: ProseMirrorNode, pos: number) => void
  // The edge of a column can be dragged. Only an editor that can change the note needs it.
  resizableTables?: boolean
}

// Everything that can be in a note: what it is made of, so an editor, and the page that is
// printed, understand the same document. What only matters while typing (reading what is pasted,
// shortcuts, typing rules) is added by the editor itself.
export function createContentExtensions(options: ContentExtensionOptions): Extensions {
  return [
    // A click or a tap on a link opens it (see handleDOMEvents in the editor). It is edited by
    // putting the cursor in it with the keyboard or by selecting it, and then using the link button.
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false },
      codeBlock: false,
    }),
    // The same block of code as before, with its words colored. The colors are only drawn: the
    // note does not change.
    CodeBlockLowlight.configure({ lowlight }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: false, tableCell: false, tableHeader: false }),
    // The edge of a column can be dragged with the mouse. On a phone the menu gives the widths.
    NoteTable.configure({ resizable: options.resizableTables ?? false, cellMinWidth: 56 }),
    NoteTableCell,
    NoteTableHeader,
    InlineMathWithDollars.configure({
      onClick: (node, pos) => options.onInlineMathClick?.(node, pos),
    }),
    NoteImageNode.configure({ labels: options.imageLabels }),
    BlockMathWithDollars.configure({
      katexOptions: { displayMode: true },
      onClick: (node, pos) => options.onBlockMathClick?.(node, pos),
    }),
  ]
}
