// The maths of the picture viewer: how big the picture is shown and where it sits. `x` and `y` are
// how far the picture was moved from the centre of the screen, in pixels, and `scale` is how many
// times bigger than "fit to the screen" it is.

export type View = { scale: number; x: number; y: number }
export type Size = { width: number; height: number }
export type Point = { x: number; y: number }

export const MIN_SCALE = 1
export const MAX_SCALE = 6
// What a double tap zooms to.
export const DOUBLE_TAP_SCALE = 2.5
// What the + and - buttons, and one notch of the wheel, multiply by.
export const ZOOM_STEP = 1.5

export const initialView: View = { scale: MIN_SCALE, x: 0, y: 0 }

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_SCALE
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

// The picture cannot be dragged so far that there is empty space between its edge and the edge of
// the screen. When it is smaller than the screen, it stays in the middle.
export function clampView(view: View, screen: Size, picture: Size): View {
  const scale = clampScale(view.scale)
  const maxX = Math.max(0, (picture.width * scale - screen.width) / 2)
  const maxY = Math.max(0, (picture.height * scale - screen.height) / 2)
  return {
    scale,
    // "+ 0" turns a -0 into 0.
    x: Math.min(maxX, Math.max(-maxX, view.x)) + 0,
    y: Math.min(maxY, Math.max(-maxY, view.y)) + 0,
  }
}

// Changes the zoom keeping still the spot of the picture that is under `focus` (measured from the
// centre of the screen), so zooming with two fingers or the wheel grows from where they are.
export function zoomAt(view: View, scale: number, focus: Point): View {
  const next = clampScale(scale)
  const ratio = next / view.scale
  return {
    scale: next,
    x: focus.x - (focus.x - view.x) * ratio,
    y: focus.y - (focus.y - view.y) * ratio,
  }
}

// A double tap zooms in where it was made, or goes back to the whole picture if it was zoomed.
export function toggleZoom(view: View, focus: Point): View {
  return view.scale > MIN_SCALE * 1.05 ? initialView : zoomAt(view, DOUBLE_TAP_SCALE, focus)
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

// One notch of the wheel: up zooms in, down zooms out.
export function wheelScale(scale: number, deltaY: number): number {
  return deltaY < 0 ? scale * ZOOM_STEP : scale / ZOOM_STEP
}
