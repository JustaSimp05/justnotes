import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useImageUrl } from '../images/useImageUrl'
import type { ImageLabels } from './imageExtension'

// How a picture of the note looks inside the editor.
export function ImageView({ node, extension }: NodeViewProps) {
  const labels = extension.options.labels as ImageLabels
  const image = useImageUrl(String(node.attrs.imageId ?? ''))

  return (
    <NodeViewWrapper className="my-2" data-image-id={String(node.attrs.imageId ?? '')}>
      {image.status === 'ready' ? (
        <img
          src={image.url}
          alt={labels.alt}
          width={image.width}
          height={image.height}
          draggable={false}
          className="block h-auto max-w-full rounded-lg"
        />
      ) : image.status === 'missing' ? (
        <div
          role="img"
          aria-label={labels.missing}
          className="rounded-lg border border-dashed border-line p-4 text-sm text-ink-muted"
        >
          {labels.missing}
        </div>
      ) : (
        <div aria-busy="true" className="h-24 rounded-lg bg-accent-soft" />
      )}
    </NodeViewWrapper>
  )
}
