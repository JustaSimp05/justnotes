import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { useImageUrl } from '../images/useImageUrl'
import { ImageViewer } from './ImageViewer'
import type { ImageLabels } from './imageExtension'
import { SIZE_BUTTONS, clampWidth, percentOf, stepWidth, widthFromDrag } from './imageResize'

type Drag = { startX: number; startPx: number; containerPx: number; rtl: boolean }

// How a picture of the note looks inside the editor, and how it is resized: with the handle at
// its corner (a finger works as well as the mouse), with the size buttons, or with the keys.
export function ImageView({
  node,
  selected,
  updateAttributes,
  editor,
  extension,
  getPos,
}: NodeViewProps) {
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
  // The picture shown big. A tap on the picture opens it; the size and the caption are changed
  // from the button of its options.
  const [viewing, setViewing] = useState(false)

  function selectThisImage() {
    const position = getPos()
    if (typeof position === 'number') editor.chain().focus().setNodeSelection(position).run()
  }

  // The caption. While it is being written the text is only in the field: it is saved when the
  // field is left, so writing a caption is one step of undo.
  const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption : ''
  const [draft, setDraft] = useState<string | null>(null)
  const [captionOpen, setCaptionOpen] = useState(false)
  const captionField = useRef<HTMLInputElement>(null)
  const showCaptionField = editor.isEditable && (caption !== '' || captionOpen || draft !== null)
  useEffect(() => {
    if (captionOpen) captionField.current?.focus()
  }, [captionOpen])

  function saveCaption(value: string) {
    const text = value.replace(/\s+/g, ' ').trim()
    if (text !== caption) updateAttributes({ caption: text })
    setDraft(null)
    if (text === '') setCaptionOpen(false)
  }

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
        {/* The picture and its controls. The handle goes at the corner of the picture only. */}
        <div className="relative">
          {image.status === 'ready' ? (
            <img
              src={image.url}
              alt={labels.alt}
              width={shown === null ? image.width : undefined}
              height={shown === null ? image.height : undefined}
              draggable={false}
              tabIndex={0}
              title={labels.open}
              onClick={() => setViewing(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setViewing(true)
                }
              }}
              className={`block h-auto max-w-full cursor-zoom-in rounded-lg ${
                shown === null ? '' : 'w-full'
              } ${selected ? 'outline-2 outline-offset-2 outline-accent' : ''}`}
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
          {canResize && !selected ? (
            <button
              type="button"
              aria-label={labels.options}
              title={labels.options}
              contentEditable={false}
              onClick={selectThisImage}
              className="absolute end-2 top-2 grid size-8 cursor-pointer place-items-center rounded-lg border border-line bg-surface-raised text-ink shadow-sm hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" x2="20" y1="7" y2="7" />
                <line x1="4" x2="20" y1="17" y2="17" />
                <circle cx="9" cy="7" r="2.5" fill="currentColor" />
                <circle cx="15" cy="17" r="2.5" fill="currentColor" />
              </svg>
            </button>
          ) : null}
          {canResize && selected ? (
            <>
              <div
                contentEditable={false}
                className="absolute start-2 top-2 flex items-center gap-0.5 rounded-lg border border-line bg-surface-raised p-0.5 shadow-sm"
              >
                <div role="group" aria-label={labels.size} className="flex gap-0.5">
                  {SIZE_BUTTONS.map((size) => (
                    <button
                      key={size}
                      type="button"
                      title={`${labels.size}: ${size}%`}
                      aria-pressed={shown === size}
                      onClick={() => updateAttributes({ width: clampWidth(size) })}
                      className={`h-8 min-w-10 cursor-pointer rounded-md px-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent ${
                        shown === size
                          ? 'bg-accent text-on-accent'
                          : 'text-ink hover:bg-accent-soft'
                      }`}
                    >
                      {size}%
                    </button>
                  ))}
                </div>
                <span
                  role="separator"
                  aria-orientation="vertical"
                  className="mx-0.5 h-5 w-px bg-line"
                />
                <button
                  type="button"
                  aria-label={labels.caption}
                  title={labels.caption}
                  aria-pressed={showCaptionField}
                  onClick={() => {
                    if (captionOpen && caption === '') setCaptionOpen(false)
                    else if (caption !== '') captionField.current?.focus()
                    else setCaptionOpen(true)
                  }}
                  className={`grid size-8 cursor-pointer place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-accent ${
                    showCaptionField ? 'bg-accent text-on-accent' : 'text-ink hover:bg-accent-soft'
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="18" height="10" x="3" y="3" rx="2" />
                    <line x1="6" x2="18" y1="17" y2="17" />
                    <line x1="9" x2="15" y1="21" y2="21" />
                  </svg>
                </button>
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
        {showCaptionField ? (
          <input
            ref={captionField}
            type="text"
            // The caption is written in the language of the user, whichever way it goes.
            dir="auto"
            aria-label={labels.caption}
            placeholder={labels.captionPlaceholder}
            value={draft ?? caption}
            onFocus={() => setDraft(caption)}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={(event) => saveCaption(event.target.value)}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault()
                event.currentTarget.blur()
              }
            }}
            className="mt-1.5 w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-center text-sm text-ink-muted placeholder:text-ink-muted/70 hover:border-line focus:border-line focus:text-ink focus:outline-none"
          />
        ) : caption !== '' ? (
          <p dir="auto" className="mt-1.5 text-center text-sm text-ink-muted">
            {caption}
          </p>
        ) : null}
      </div>
      {viewing && image.status === 'ready' ? (
        <ImageViewer
          url={image.url}
          alt={labels.alt}
          labels={{
            close: labels.viewClose,
            zoomIn: labels.viewZoomIn,
            zoomOut: labels.viewZoomOut,
            reset: labels.viewReset,
          }}
          onClose={() => setViewing(false)}
        />
      ) : null}
    </NodeViewWrapper>
  )
}
