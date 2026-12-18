import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'

// Moving the pinned notes of a list by holding one and dragging it to another place. It works
// with a mouse (hold the button) and with a finger (press and hold), because it uses pointer
// events and not the drag and drop of HTML, which phones do not do well.
// Holding without moving starts it; moving before the time is up is a click or a scroll.

export const HOLD_MS = 400
// How far the pointer can wander while holding before it counts as a scroll or a drag.
const TOLERANCE_PX = 10
// The menu a long press opens (a phone) must not come up when the press starts a move, and for a
// moment after it ends.
const MENU_GRACE_MS = 600

export type ReorderState = { noteId: string; toIndex: number }

type Press = {
  noteId: string
  x: number
  y: number
  timer: ReturnType<typeof setTimeout>
}

export function useHoldToReorder({
  ids,
  onMove,
  holdMs = HOLD_MS,
}: {
  // The notes that can be moved, in the order they are shown.
  ids: readonly string[]
  // The note moved to the place `toIndex` of `ids`.
  onMove: (noteId: string, toIndex: number) => void
  holdMs?: number
}) {
  const [active, setActive] = useState<ReorderState | null>(null)
  const activeRef = useRef<ReorderState | null>(null)
  const rows = useRef(new Map<string, HTMLElement>())
  const press = useRef<Press | null>(null)
  // When a hold started or ended, so the click and the menu that come with it can be ignored.
  const lastHeldAt = useRef(0)

  function setState(next: ReorderState | null) {
    activeRef.current = next
    setActive(next)
  }

  function stopPress() {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }

  // The place under the pointer: the row it is over, or the nearest end.
  function indexAt(clientY: number): number {
    let index = 0
    ids.forEach((id, position) => {
      const rect = rows.current.get(id)?.getBoundingClientRect()
      if (rect && clientY >= rect.top) index = position
    })
    return index
  }

  // The row element is kept to measure it, and to stop the screen from scrolling while a note is
  // being moved (React's own touch listeners cannot stop a scroll).
  function register(noteId: string, element: HTMLElement | null) {
    const known = rows.current.get(noteId)
    if (known === element) return
    if (known) known.removeEventListener('touchmove', preventScrollWhileMoving)
    if (element) {
      rows.current.set(noteId, element)
      element.addEventListener('touchmove', preventScrollWhileMoving, { passive: false })
    } else {
      rows.current.delete(noteId)
    }
  }

  function preventScrollWhileMoving(event: Event) {
    if (activeRef.current && event.cancelable) event.preventDefault()
  }

  function bind(noteId: string) {
    return {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        // Only the main button, and not the buttons inside the row (the options one).
        if (event.button !== 0) return
        if (event.target instanceof Element && event.target.closest('[data-no-reorder]')) return
        stopPress()
        const element = event.currentTarget
        const { pointerId } = event
        const timer = setTimeout(() => {
          press.current = null
          lastHeldAt.current = Date.now()
          setState({ noteId, toIndex: Math.max(0, ids.indexOf(noteId)) })
          element.setPointerCapture?.(pointerId)
        }, holdMs)
        press.current = { noteId, x: event.clientX, y: event.clientY, timer }
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const current = activeRef.current
        if (current) {
          const toIndex = indexAt(event.clientY)
          if (toIndex !== current.toIndex) setState({ ...current, toIndex })
          return
        }
        const waiting = press.current
        if (
          waiting &&
          Math.hypot(event.clientX - waiting.x, event.clientY - waiting.y) > TOLERANCE_PX
        ) {
          stopPress()
        }
      },
      onPointerUp() {
        stopPress()
        const current = activeRef.current
        if (!current) return
        lastHeldAt.current = Date.now()
        setState(null)
        if (current.toIndex !== ids.indexOf(current.noteId)) {
          onMove(current.noteId, current.toIndex)
        }
      },
      onPointerCancel() {
        stopPress()
        if (activeRef.current) lastHeldAt.current = Date.now()
        setState(null)
      },
    }
  }

  return {
    active,
    register,
    bind,
    // The click that ends a hold must not open the note.
    shouldIgnoreClick: () => Date.now() - lastHeldAt.current < 300,
    // The menu of a long press must not open while a note is being moved.
    shouldBlockMenu: () =>
      activeRef.current !== null ||
      press.current !== null ||
      Date.now() - lastHeldAt.current < MENU_GRACE_MS,
  }
}
