import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { hexToHsv, hsvToHex, normalizeHex } from './colors'
import type { Hsv } from './colors'

export type ColorPickerLabels = {
  // The name of the whole picker.
  label: string
  // The square where saturation (left to right) and brightness (bottom to top) are chosen.
  area: string
  areaValue: (saturation: number, brightness: number) => string
  // The bar where the hue is chosen.
  hue: string
  hueValue: (degrees: number) => string
  // The field to type the color in hexadecimal.
  hex: string
  invalidHex: string
  // The colors chosen lately.
  recent: string
  // The button to take a color from anywhere on the screen.
  eyedropper: string
}

export type ColorPickerProps = {
  // The color, as "#rrggbb".
  value: string
  labels: ColorPickerLabels
  onChange: (hex: string) => void
  // Called when a choice is finished (the pointer is released, a color is typed or taken from the
  // list or the screen), so the app can remember it. Not on every step of a drag.
  onCommit?: (hex: string) => void
  // The colors chosen lately, the last one first.
  recent?: readonly string[]
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

// What the browser has to take a color from the screen (Chromium, so also the desktop app).
type EyeDropperLike = { open: () => Promise<{ sRGBHex: string }> }
function getEyeDropper(): (new () => EyeDropperLike) | null {
  const found = (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper
  return found ?? null
}

// A thing that is dragged with a finger, a mouse or a pen, inside a box.
function useDrag(onMove: (x: number, y: number) => void, onEnd: () => void) {
  const box = useRef<HTMLDivElement>(null)

  function move(event: PointerEvent<HTMLDivElement>) {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    onMove(
      clamp((event.clientX - rect.left) / rect.width),
      clamp((event.clientY - rect.top) / rect.height),
    )
  }

  return {
    box,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        event.currentTarget.focus()
        move(event)
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        if (event.buttons === 1) move(event)
      },
      onPointerUp: onEnd,
    },
  }
}

// The square of saturation and brightness. It is the same for any language, so it always goes from
// left to right.
function SaturationArea({
  hsv,
  labels,
  onChange,
  onCommit,
}: {
  hsv: Hsv
  labels: ColorPickerLabels
  onChange: (hsv: Hsv) => void
  onCommit: () => void
}) {
  const { box, handlers } = useDrag((x, y) => onChange({ ...hsv, s: x, v: 1 - y }), onCommit)

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.01
    const next = { ...hsv }
    if (event.key === 'ArrowRight') next.s = clamp(hsv.s + step)
    else if (event.key === 'ArrowLeft') next.s = clamp(hsv.s - step)
    else if (event.key === 'ArrowUp') next.v = clamp(hsv.v + step)
    else if (event.key === 'ArrowDown') next.v = clamp(hsv.v - step)
    else return
    event.preventDefault()
    onChange(next)
  }

  const saturation = Math.round(hsv.s * 100)
  const brightness = Math.round(hsv.v * 100)
  return (
    <div
      ref={box}
      dir="ltr"
      role="slider"
      tabIndex={0}
      aria-label={labels.area}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={saturation}
      aria-valuetext={labels.areaValue(saturation, brightness)}
      onKeyDown={handleKeyDown}
      onBlur={onCommit}
      {...handlers}
      style={{
        backgroundImage: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, hsl(${hsv.h} 100% 50%))`,
      }}
      className="relative h-40 w-full cursor-crosshair touch-none rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        aria-hidden="true"
        style={{
          left: `${hsv.s * 100}%`,
          top: `${(1 - hsv.v) * 100}%`,
          backgroundColor: hsvToHex(hsv),
        }}
        className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
      />
    </div>
  )
}

// The bar of hues, from red all around the circle back to red.
function HueBar({
  hsv,
  labels,
  onChange,
  onCommit,
}: {
  hsv: Hsv
  labels: ColorPickerLabels
  onChange: (hsv: Hsv) => void
  onCommit: () => void
}) {
  const { box, handlers } = useDrag(
    (x) => onChange({ ...hsv, h: Math.min(359.99, x * 360) }),
    onCommit,
  )

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 10 : 1
    let h = hsv.h
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') h += step
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') h -= step
    else if (event.key === 'PageUp') h += 30
    else if (event.key === 'PageDown') h -= 30
    else if (event.key === 'Home') h = 0
    else if (event.key === 'End') h = 359
    else return
    event.preventDefault()
    onChange({ ...hsv, h: Math.min(359.99, Math.max(0, h)) })
  }

  const degrees = Math.round(hsv.h)
  return (
    <div
      ref={box}
      dir="ltr"
      role="slider"
      tabIndex={0}
      aria-label={labels.hue}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={degrees}
      aria-valuetext={labels.hueValue(degrees)}
      onKeyDown={handleKeyDown}
      onBlur={onCommit}
      {...handlers}
      style={{
        backgroundImage:
          'linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))',
      }}
      className="relative h-3 w-full cursor-pointer touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        aria-hidden="true"
        style={{ left: `${(hsv.h / 360) * 100}%`, backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
        className="pointer-events-none absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
      />
    </div>
  )
}

// A panel to choose any color: a square for saturation and brightness, a bar for the hue, a field
// for the hexadecimal code, the colors used lately and, where the system can, an eyedropper.
export function ColorPicker({ value, labels, onChange, onCommit, recent = [] }: ColorPickerProps) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value))
  // What is being typed in the field, while it is not (yet) a color.
  const [draft, setDraft] = useState<string | null>(null)
  const EyeDropper = getEyeDropper()

  // The color changed from outside: follow it. What was chosen here is the same color, so the hue
  // is kept (a gray has no hue of its own).
  if (hsvToHex(hsv) !== value) setHsv(hexToHsv(value))

  function choose(next: Hsv) {
    setHsv(next)
    setDraft(null)
    onChange(hsvToHex(next))
  }

  function commit() {
    onCommit?.(hsvToHex(hsv))
  }

  function handleHexChange(text: string) {
    setDraft(text)
    const hex = normalizeHex(text)
    if (hex !== null) {
      setHsv(hexToHsv(hex))
      onChange(hex)
    }
  }

  function finishHex() {
    const hex = draft === null ? null : normalizeHex(draft)
    setDraft(null)
    if (hex !== null) onCommit?.(hex)
  }

  function pick(hex: string) {
    setHsv(hexToHsv(hex))
    setDraft(null)
    onChange(hex)
    onCommit?.(hex)
  }

  async function takeFromScreen() {
    if (!EyeDropper) return
    try {
      const { sRGBHex } = await new EyeDropper().open()
      const hex = normalizeHex(sRGBHex)
      if (hex !== null) pick(hex)
    } catch {
      // The user cancelled with Escape: nothing to do.
    }
  }

  const invalid = draft !== null && draft.trim() !== '' && normalizeHex(draft) === null

  return (
    <div role="group" aria-label={labels.label} className="flex w-64 max-w-full flex-col gap-3">
      <SaturationArea hsv={hsv} labels={labels} onChange={choose} onCommit={commit} />
      <HueBar hsv={hsv} labels={labels} onChange={choose} onCommit={commit} />

      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          style={{ backgroundColor: value }}
          className="size-10 shrink-0 rounded-lg border border-line"
        />
        <div
          dir="ltr"
          className={`flex h-10 min-w-0 flex-1 items-center rounded-lg border bg-surface-raised px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${invalid ? 'border-accent' : 'border-line'}`}
        >
          <span aria-hidden="true" className="text-ink-muted">
            #
          </span>
          <input
            type="text"
            aria-label={labels.hex}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? 'color-picker-hex-error' : undefined}
            value={draft ?? value.slice(1)}
            maxLength={7}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => handleHexChange(event.target.value)}
            onBlur={finishHex}
            onKeyDown={(event) => {
              if (event.key === 'Enter') finishHex()
            }}
            className="ms-1 min-w-0 flex-1 bg-transparent text-base text-ink outline-none"
          />
        </div>
        {EyeDropper ? (
          <button
            type="button"
            aria-label={labels.eyedropper}
            title={labels.eyedropper}
            onClick={() => void takeFromScreen()}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-line text-ink-muted outline-none hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m2 22 1-1h3l9-9" />
              <path d="M3 21v-3l9-9" />
              <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z" />
            </svg>
          </button>
        ) : null}
      </div>
      {invalid ? (
        <p id="color-picker-hex-error" role="alert" className="text-xs text-accent">
          {labels.invalidHex}
        </p>
      ) : null}

      {recent.length > 0 ? (
        <div role="group" aria-label={labels.recent} className="flex flex-wrap gap-2">
          {recent.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={hex}
              aria-pressed={hex === value}
              title={hex}
              onClick={() => pick(hex)}
              style={{ backgroundColor: hex }}
              className={`size-7 rounded-md border outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${hex === value ? 'border-2 border-ink' : 'border-line'}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
