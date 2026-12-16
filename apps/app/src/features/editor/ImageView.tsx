import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useRef, useState } from 'react'
import { useImageUrl } from '../images/useImageUrl'
import type { ImageLabels } from './imageExtension'
import { SIZE_BUTTONS, clampWidth, percentOf, stepWidth, widthFromDrag } from './imageResize'

type Drag = { startX: number; startPx: number; containerPx: number; rtl: boolean }

// How a picture of the note looks inside the editor, and how it is resized: with the handle at
// its corner (a finger works as well as the mouse), with the size buttons, or with the keys.
export function ImageView({ node, selected, updateAttributes, editor, extension }: NodeViewProps) {
  const labels = extension.options.labels as ImageLabels
  const image = useImageUrl(String(node.attrs.imageId ?? ''))
  const saved = typeof node.attrs.width === 'number' ? node.attrs.width : null
  // While the handle is dragged the width is only shown. It is saved when it is let go, so one
  // resize is one step of undo.
  const [dragged, setDragged] = useState<number | null>(null)
  const shown = dragged ?? saved
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const latest = useRef<number | null>(null)
  const canResize = editor.isEditable && image.status === 'ready'

  function currentPercent(): number {
    const element = box.current
    return percentOf(
      element?.getBoundingClientRect().width ?? 0,
      element?.parentElement?.getBoundingClientRect().width ?? 0,
    )
  }

  function startDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const element = box.current
    if (!element) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = {
      startX: event.clientX,
      startPx: element.getBoundingClientRect().width,
      containerPx: element.parentElement?.getBoundingClientRect().width ?? 0,
      rtl: getComputedStyle(element).direction === 'rtl',
    }
  }

  function moveDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current) return
    const width = widthFromDrag(
      current.startPx,
      event.clientX - current.startX,
      current.containerPx,
      current.rtl,
    )
    latest.current = width
    setDragged(width)
  }

  function endDrag() {
    if (drag.current && latest.current !== null) updateAttributes({ width: latest.current })
    drag.current = null
    latest.current = null
    setDragged(null)
  }

  function resizeWithKeys(event: React.KeyboardEvent<HTMLButtonElement>) {
    const direction =
      event.key === 'ArrowRight' || event.key === 'ArrowUp'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          ? -1
          : null
    if (direction === null) return
    event.preventDefault()
    event.stopPropagation()
    updateAttributes({ width: stepWidth(shown ?? currentPercent(), direction) })
  }

  return (
    <NodeViewWrapper className="my-2" data-image-id={String(node.attrs.imageId ?? '')}>
      <div
        ref={box}
        data-image-box=""
        className={`relative max-w-full ${shown === null ? 'w-fit' : ''}`}
        style={shown === null ? undefined : { width: `${shown}%` }}
      >
        {image.status === 'ready' ? (
          <img
            src={image.url}
            alt={labels.alt}
            width={shown === null ? image.width : undefined}
            height={shown === null ? image.height : undefined}
            draggable={false}
            className={`block h-auto max-w-full rounded-lg ${shown === null ? '' : 'w-full'} ${
              selected ? 'outline-2 outline-offset-2 outline-accent' : ''
            }`}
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
        {canResize && selected ? (
          <>
            <div
              role="group"
              aria-label={labels.size}
              contentEditable={false}
              className="absolute start-2 top-2 flex gap-0.5 rounded-lg border border-line bg-surface-raised p-0.5 shadow-sm"
            >
              {SIZE_BUTTONS.map((size) => (
                <button
                  key={size}
                  type="button"
                  title={`${labels.size}: ${size}%`}
                  aria-pressed={shown === size}
                  onClick={() => updateAttributes({ width: clampWidth(size) })}
                  className={`h-8 min-w-10 cursor-pointer rounded-md px-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent ${
                    shown === size ? 'bg-accent text-on-accent' : 'text-ink hover:bg-accent-soft'
                  }`}
                >
                  {size}%
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label={labels.resizeHandle}
              title={labels.resizeHandle}
              contentEditable={false}
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={resizeWithKeys}
              className="absolute -bottom-2 -end-2 size-5 cursor-nwse-resize touch-none rounded-full border-2 border-accent bg-surface after:absolute after:-inset-2.5 after:content-[''] rtl:cursor-nesw-resize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
          </>
        ) : null}
      </div>
    </NodeViewWrapper>
  )
}
