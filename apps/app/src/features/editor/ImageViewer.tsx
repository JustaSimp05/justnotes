import { useEffect, useRef, useState } from 'react'
import { useBackAction } from '../../components/back/useBackAction'
import type { MouseEvent, PointerEvent, WheelEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  MAX_SCALE,
  MIN_SCALE,
  ZOOM_STEP,
  clampView,
  distance,
  initialView,
  midpoint,
  toggleZoom,
  wheelScale,
  zoomAt,
} from './imageZoom'
import type { Point, Size, View } from './imageZoom'

export type ImageViewerLabels = {
  close: string
  zoomIn: string
  zoomOut: string
  // The button that goes back to the whole picture.
  reset: string
}

export type ImageViewerProps = {
  url: string
  alt: string
  labels: ImageViewerLabels
  onClose: () => void
}

// Two taps closer than this (in ms) and than DOUBLE_TAP_DISTANCE (in px) are a double tap.
const DOUBLE_TAP_TIME = 300
const DOUBLE_TAP_DISTANCE = 30
// A touch that moves less than this is a tap, not a drag.
const TAP_SLOP = 8

const buttonStyles =
  'grid size-11 place-items-center rounded-full bg-black/60 text-xl leading-none text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40'

// The picture of a note shown big, over everything. It zooms with two fingers (or the wheel, or the
// buttons), it is moved with one finger once it is zoomed, and a double tap zooms in and out. It
// shows the picture only: nothing in it changes the note.
export function ImageViewer({ url, alt, labels, onClose }: ImageViewerProps) {
  const [view, setView] = useState<View>(initialView)
  const stage = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<{ startDistance: number; startScale: number } | null>(null)
  const lastTap = useRef<{ time: number; point: Point } | null>(null)
  const moved = useRef(0)
  const lastPointerType = useRef('')
  useBackAction(true, onClose)

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButton.current?.focus()
    return () => opener?.focus()
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [onClose])

  // The sizes that decide how far the picture can be moved.
  function sizes(): { screen: Size; picture: Size } {
    const area = stage.current
    const image = picture.current
    return {
      screen: { width: area?.clientWidth ?? 0, height: area?.clientHeight ?? 0 },
      picture: { width: image?.offsetWidth ?? 0, height: image?.offsetHeight ?? 0 },
    }
  }

  function update(next: View) {
    const { screen, picture: size } = sizes()
    setView(clampView(next, screen, size))
  }

  // Where a point of the window is, measured from the centre of the stage.
  function fromCentre(clientX: number, clientY: number): Point {
    const rect = stage.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: clientX - (rect.left + rect.width / 2), y: clientY - (rect.top + rect.height / 2) }
  }

  function zoomBy(factor: number) {
    update(zoomAt(view, view.scale * factor, { x: 0, y: 0 }))
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    moved.current = 0
    lastPointerType.current = event.pointerType
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gesture.current = { startDistance: distance(a, b), startScale: view.scale }
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const point = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, point)
    moved.current += Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y)

    if (pointers.current.size >= 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()]
      const middle = midpoint(a, b)
      const ratio = distance(a, b) / Math.max(1, gesture.current.startDistance)
      update(zoomAt(view, gesture.current.startScale * ratio, fromCentre(middle.x, middle.y)))
    } else if (view.scale > MIN_SCALE) {
      update({ ...view, x: view.x + point.x - previous.x, y: view.y + point.y - previous.y })
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const wasAlone = pointers.current.size === 1
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) gesture.current = null
    // Only a touch that did not move is a tap. A mouse has its own double click.
    if (!wasAlone || moved.current > TAP_SLOP || event.pointerType === 'mouse') return
    const point = { x: event.clientX, y: event.clientY }
    const before = lastTap.current
    if (
      before &&
      event.timeStamp - before.time < DOUBLE_TAP_TIME &&
      distance(before.point, point) < DOUBLE_TAP_DISTANCE
    ) {
      lastTap.current = null
      update(toggleZoom(view, fromCentre(point.x, point.y)))
    } else {
      lastTap.current = { time: event.timeStamp, point }
    }
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    gesture.current = null
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    update(
      zoomAt(view, wheelScale(view.scale, event.deltaY), fromCentre(event.clientX, event.clientY)),
    )
  }

  function handleDoubleClick(event: MouseEvent<HTMLDivElement>) {
    // A touch double tap is told apart above, so it is not counted twice.
    if (lastPointerType.current !== 'mouse') return
    update(toggleZoom(view, fromCentre(event.clientX, event.clientY)))
  }

  const zoomed = view.scale > MIN_SCALE

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[60] flex flex-col bg-black/95"
    >
      <div
        ref={stage}
        data-viewer-stage=""
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        className={`flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden ${
          zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
        }`}
      >
        <img
          ref={picture}
          src={url}
          alt={alt}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          className="max-h-full max-w-full object-contain will-change-transform"
        />
      </div>
      <div
        className="absolute inset-x-0 top-0 flex items-center justify-end gap-2 p-3"
        style={{ paddingTop: 'max(0.75rem, var(--sat, 0px))' }}
      >
        <button
          type="button"
          aria-label={labels.zoomOut}
          title={labels.zoomOut}
          disabled={view.scale <= MIN_SCALE}
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          className={buttonStyles}
        >
          −
        </button>
        <button
          type="button"
          aria-label={labels.zoomIn}
          title={labels.zoomIn}
          disabled={view.scale >= MAX_SCALE}
          onClick={() => zoomBy(ZOOM_STEP)}
          className={buttonStyles}
        >
          +
        </button>
        <button
          type="button"
          aria-label={labels.reset}
          title={labels.reset}
          disabled={!zoomed}
          onClick={() => setView(initialView)}
          className={`${buttonStyles} text-sm`}
        >
          1:1
        </button>
        <button
          ref={closeButton}
          type="button"
          aria-label={labels.close}
          title={`${labels.close} (Esc)`}
          onClick={onClose}
          className={buttonStyles}
        >
          ✕
        </button>
      </div>
    </div>,
    document.body,
  )
}
