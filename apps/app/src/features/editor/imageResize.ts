// How wide a picture is shown in the note: a percentage of the width of the note, so it adapts to
// a narrow phone screen and to a wide window. No width at all (null) is the size of the file,
// never wider than the note.

export const MIN_WIDTH = 10
export const MAX_WIDTH = 100
// The sizes of the buttons that show when a picture is selected.
export const SIZE_BUTTONS = [25, 50, 75, 100] as const
// How much the keyboard changes the width each time.
export const KEY_STEP = 10

export function clampWidth(width: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))
}

// The width after dragging the handle `deltaPx` pixels, from a picture that was `startPx` wide in a
// note `containerPx` wide. In a right-to-left language the handle is on the left, so the
// direction is the opposite.
export function widthFromDrag(
  startPx: number,
  deltaPx: number,
  containerPx: number,
  rtl = false,
): number {
  if (containerPx <= 0) return MAX_WIDTH
  const moved = rtl ? -deltaPx : deltaPx
  return clampWidth(((startPx + moved) / containerPx) * 100)
}

// The next width when the keyboard makes the picture bigger (1) or smaller (-1).
export function stepWidth(current: number, direction: 1 | -1): number {
  return clampWidth(current + direction * KEY_STEP)
}

// How wide a picture is now, as a percentage of the note.
export function percentOf(boxPx: number, containerPx: number): number {
  if (containerPx <= 0) return MAX_WIDTH
  return clampWidth((boxPx / containerPx) * 100)
}
