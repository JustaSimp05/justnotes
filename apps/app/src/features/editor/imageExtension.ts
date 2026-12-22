import { NodeSelection } from '@tiptap/pm/state'
import { Node, ReactNodeViewRenderer, mergeAttributes } from '@tiptap/react'
import { ImageView } from './ImageView'
import { clampWidth, percentOf, stepWidth } from './imageResize'

export type ImageLabels = {
  // Description of a picture for screen readers.
  alt: string
  // Shown where a picture cannot be found, for example if its file was removed.
  missing: string
  // The button of the toolbar, also its tooltip, and what is said when a file cannot be added.
  button: string
  notImage: string
  failed: string
  // The group of size buttons of a selected picture, and its handle to drag.
  size: string
  resizeHandle: string
  // The caption button of a selected picture, and the empty field of the caption.
  caption: string
  captionPlaceholder: string
  // Open a picture big (the tooltip of the picture), and the button with its options.
  open: string
  options: string
  // The buttons of the viewer of a picture.
  viewClose: string
  viewZoomIn: string
  viewZoomOut: string
  viewReset: string
}

// A picture in its own block. The note only keeps the id of the picture: the file is in the
// local database (see features/images), so notes stay small.
export const NoteImageNode = Node.create<{ labels: ImageLabels }>({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,

  addOptions() {
    return {
      labels: {
        alt: '',
        missing: '',
        button: '',
        notImage: '',
        failed: '',
        size: '',
        resizeHandle: '',
        caption: '',
        captionPlaceholder: '',
        open: '',
        options: '',
        viewClose: '',
        viewZoomIn: '',
        viewZoomOut: '',
        viewReset: '',
      },
    }
  },

  addAttributes() {
    return {
      imageId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-image-id'),
        renderHTML: (attributes) =>
          attributes.imageId ? { 'data-image-id': String(attributes.imageId) } : {},
      },
      // A line of plain text under the picture. Empty when it has none.
      caption: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-caption') ?? '',
        renderHTML: (attributes) =>
          typeof attributes.caption === 'string' && attributes.caption !== ''
            ? { 'data-caption': attributes.caption }
            : {},
      },
      // How wide it is shown, as a percentage of the note. Without it, the size of the file.
      width: {
        default: null,
        parseHTML: (element) => {
          const width = Number(element.getAttribute('data-width'))
          return Number.isFinite(width) && width > 0 ? clampWidth(width) : null
        },
        renderHTML: (attributes) =>
          typeof attributes.width === 'number' ? { 'data-width': String(attributes.width) } : {},
      },
    }
  },

  parseHTML() {
    return [{ tag: 'img[data-image-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)]
  },

  // With a picture selected, + and - make it bigger and smaller.
  addKeyboardShortcuts() {
    const resize = (direction: 1 | -1) => () => {
      const { selection } = this.editor.state
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== this.name) {
        return false
      }
      const wrapper = this.editor.view.nodeDOM(selection.from)
      const box = wrapper instanceof HTMLElement ? wrapper.querySelector('[data-image-box]') : null
      const current = percentOf(
        box?.getBoundingClientRect().width ?? 0,
        wrapper instanceof HTMLElement ? wrapper.getBoundingClientRect().width : 0,
      )
      return this.editor.commands.updateAttributes(this.name, {
        width: stepWidth(current, direction),
      })
    }
    return { '+': resize(1), '=': resize(1), '-': resize(-1) }
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView)
  },
})
