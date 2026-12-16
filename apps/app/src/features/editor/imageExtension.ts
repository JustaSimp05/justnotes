import { Node, ReactNodeViewRenderer, mergeAttributes } from '@tiptap/react'
import { ImageView } from './ImageView'

export type ImageLabels = {
  // Description of a picture for screen readers.
  alt: string
  // Shown where a picture cannot be found, for example if its file was removed.
  missing: string
  // The button of the toolbar, also its tooltip, and what is said when a file cannot be added.
  button: string
  notImage: string
  failed: string
}

// A picture in its own block. The note only keeps the id of the picture: the file is in the
// local database (see features/images), so notes stay small.
export const NoteImageNode = Node.create<{ labels: ImageLabels }>({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,

  addOptions() {
    return { labels: { alt: '', missing: '', button: '', notImage: '', failed: '' } }
  },

  addAttributes() {
    return {
      imageId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-image-id'),
        renderHTML: (attributes) =>
          attributes.imageId ? { 'data-image-id': String(attributes.imageId) } : {},
      },
    }
  },

  parseHTML() {
    return [{ tag: 'img[data-image-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView)
  },
})
