import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { colorPickerLabels } from '../../test/colorPickerLabels'
import { ColorPicker } from './ColorPicker'

// jsdom does not have pointer events: a mouse event with the same name does the same here.
beforeAll(() => {
  if (!('PointerEvent' in window)) {
    class PointerEventShim extends MouseEvent {
      pointerId: number
      constructor(type: string, init: MouseEventInit & { pointerId?: number } = {}) {
        super(type, init)
        this.pointerId = init.pointerId ?? 1
      }
    }
    Object.defineProperty(window, 'PointerEvent', { value: PointerEventShim, configurable: true })
  }
})

afterEach(() => {
  delete (window as unknown as { EyeDropper?: unknown }).EyeDropper
})

function Harness({
  start = '#ff0000',
  recent,
  onCommit,
  onChange,
}: {
  start?: string
  recent?: string[]
  onCommit?: (hex: string) => void
  onChange?: (hex: string) => void
}) {
  const [value, setValue] = useState(start)
  return (
    <>
      <ColorPicker
        value={value}
        labels={colorPickerLabels}
        recent={recent}
        onCommit={onCommit}
        onChange={(hex) => {
          setValue(hex)
          onChange?.(hex)
        }}
      />
      <output data-testid="value">{value}</output>
    </>
  )
}

const area = () => screen.getByRole('slider', { name: 'Saturation and brightness' })
const hue = () => screen.getByRole('slider', { name: 'Hue' })
const hexField = () => screen.getByRole('textbox', { name: 'Hex color' })
const value = () => screen.getByTestId('value').textContent

function sizeBox(element: HTMLElement) {
  element.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0 }) as DOMRect
}

describe('ColorPicker', () => {
  it('is a group with a name, and shows the color in the field', () => {
    render(<Harness start="#c580bb" />)
    expect(screen.getByRole('group', { name: 'Color picker' })).toBeInTheDocument()
    expect(hexField()).toHaveValue('c580bb')
  })

  it('describes the color for a screen reader', () => {
    render(<Harness start="#ff0000" />)
    expect(area()).toHaveAttribute('aria-valuetext', 'Saturation 100%, brightness 100%')
    expect(hue()).toHaveAttribute('aria-valuetext', '0 degrees')
    render(<Harness start="#00ff00" />)
    expect(screen.getAllByRole('slider', { name: 'Hue' })[1]).toHaveAttribute(
      'aria-valuetext',
      '120 degrees',
    )
  })

  describe('with the square', () => {
    it('chooses the saturation and brightness where it is pressed', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(area())
      // Left edge is no saturation (white at the top), the bottom is black.
      fireEvent.pointerDown(area(), { clientX: 0, clientY: 0, button: 0 })
      expect(value()).toBe('#ffffff')
      fireEvent.pointerDown(area(), { clientX: 200, clientY: 100, button: 0 })
      expect(value()).toBe('#000000')
      fireEvent.pointerDown(area(), { clientX: 200, clientY: 0, button: 0 })
      expect(value()).toBe('#ff0000')
    })

    it('follows the pointer while it is down, and only then', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: 100, clientY: 50, button: 0 })
      const pressed = value()
      fireEvent.pointerMove(area(), { clientX: 0, clientY: 0, buttons: 0 })
      expect(value()).toBe(pressed)
      fireEvent.pointerMove(area(), { clientX: 0, clientY: 0, buttons: 1 })
      expect(value()).toBe('#ffffff')
    })

    it('keeps the hue while the color goes through black or gray', () => {
      render(<Harness start="#0000ff" />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: 200, clientY: 100, button: 0 })
      expect(value()).toBe('#000000')
      expect(hue()).toHaveAttribute('aria-valuenow', '240')
      fireEvent.pointerDown(area(), { clientX: 200, clientY: 0, button: 0 })
      expect(value()).toBe('#0000ff')
    })

    it('stays inside when the pointer goes out of it', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: -50, clientY: 500, button: 0 })
      expect(value()).toBe('#000000')
    })

    it('ignores the buttons that are not the main one', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: 0, clientY: 0, button: 2 })
      expect(value()).toBe('#ff0000')
    })

    it('moves with the arrows, a little, or a lot with Shift', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      area().focus()
      await user.keyboard('{ArrowLeft}')
      expect(area()).toHaveAttribute('aria-valuenow', '99')
      await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
      expect(area()).toHaveAttribute('aria-valuenow', '89')
      await user.keyboard('{ArrowDown}')
      expect(area()).toHaveAttribute('aria-valuetext', 'Saturation 89%, brightness 99%')
      await user.keyboard('{ArrowUp}{ArrowRight}')
      expect(area()).toHaveAttribute('aria-valuetext', 'Saturation 90%, brightness 100%')
    })

    it('does not go past the edges with the arrows', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      area().focus()
      await user.keyboard('{ArrowRight}{ArrowUp}')
      expect(value()).toBe('#ff0000')
    })
  })

  describe('with the bar of hues', () => {
    it('chooses the hue where it is pressed', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(hue())
      fireEvent.pointerDown(hue(), { clientX: 100, clientY: 0, button: 0 })
      expect(value()).toBe('#00ffff')
      fireEvent.pointerDown(hue(), { clientX: 200, clientY: 0, button: 0 })
      expect(hue()).toHaveAttribute('aria-valuenow', '360')
      expect(value()).toBe('#ff0000')
    })

    it('moves with the arrows, PageUp, PageDown, Home and End', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      hue().focus()
      await user.keyboard('{ArrowRight}')
      expect(hue()).toHaveAttribute('aria-valuenow', '1')
      await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
      expect(hue()).toHaveAttribute('aria-valuenow', '11')
      await user.keyboard('{PageUp}')
      expect(hue()).toHaveAttribute('aria-valuenow', '41')
      await user.keyboard('{PageDown}{ArrowLeft}')
      expect(hue()).toHaveAttribute('aria-valuenow', '10')
      await user.keyboard('{End}')
      expect(hue()).toHaveAttribute('aria-valuenow', '359')
      await user.keyboard('{Home}')
      expect(hue()).toHaveAttribute('aria-valuenow', '0')
      await user.keyboard('{ArrowLeft}')
      expect(hue()).toHaveAttribute('aria-valuenow', '0')
    })

    it('keeps the square where it was', async () => {
      const user = userEvent.setup()
      render(<Harness start="#80ff80" />)
      const before = area().getAttribute('aria-valuetext')
      hue().focus()
      await user.keyboard('{PageUp}')
      expect(area().getAttribute('aria-valuetext')).toBe(before)
    })
  })

  describe('with the hex field', () => {
    it('takes the color as soon as it is a color, in any way of writing it', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      await user.clear(hexField())
      await user.type(hexField(), 'C580BB')
      expect(value()).toBe('#c580bb')
      await user.clear(hexField())
      await user.type(hexField(), '#0f0')
      expect(value()).toBe('#00ff00')
      expect(hue()).toHaveAttribute('aria-valuenow', '120')
    })

    it('says so when what is typed is not a color, and keeps the last color', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      await user.clear(hexField())
      await user.type(hexField(), 'zz')
      expect(value()).toBe('#ff0000')
      expect(hexField()).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByRole('alert')).toHaveTextContent('Type a color like #c580bb')
    })

    it('says nothing while the field is empty, and goes back to the color when it is left', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      await user.clear(hexField())
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await user.type(hexField(), 'zz')
      await user.tab()
      expect(hexField()).toHaveValue('ff0000')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('does not take more than a color can have', async () => {
      const user = userEvent.setup()
      render(<Harness start="#ff0000" />)
      await user.clear(hexField())
      await user.type(hexField(), '#1234567890')
      expect((hexField() as HTMLInputElement).value.length).toBeLessThanOrEqual(7)
    })

    it('follows the color when it changes with the square', () => {
      render(<Harness start="#ff0000" />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: 0, clientY: 0, button: 0 })
      expect(hexField()).toHaveValue('ffffff')
    })
  })

  describe('telling the app that a choice is finished', () => {
    it('does it when the pointer is released, not on every step', () => {
      const onCommit = vi.fn()
      render(<Harness onCommit={onCommit} />)
      sizeBox(area())
      fireEvent.pointerDown(area(), { clientX: 0, clientY: 0, button: 0 })
      fireEvent.pointerMove(area(), { clientX: 50, clientY: 50, buttons: 1 })
      expect(onCommit).not.toHaveBeenCalled()
      fireEvent.pointerUp(area())
      expect(onCommit).toHaveBeenCalledTimes(1)
      expect(onCommit).toHaveBeenCalledWith(value())
    })

    it('does it when the field is left with a color, and not with something that is not one', async () => {
      const user = userEvent.setup()
      const onCommit = vi.fn()
      render(<Harness onCommit={onCommit} />)
      await user.clear(hexField())
      await user.type(hexField(), 'zz')
      await user.tab()
      expect(onCommit).not.toHaveBeenCalled()
      await user.click(hexField())
      await user.clear(hexField())
      await user.type(hexField(), '00ff00{Enter}')
      expect(onCommit).toHaveBeenCalledWith('#00ff00')
    })

    it('does it when a recent color is chosen', async () => {
      const user = userEvent.setup()
      const onCommit = vi.fn()
      render(<Harness recent={['#112233']} onCommit={onCommit} />)
      await user.click(screen.getByRole('button', { name: '#112233' }))
      expect(onCommit).toHaveBeenCalledWith('#112233')
    })

    it('does it when the keyboard leaves a slider', async () => {
      const user = userEvent.setup()
      const onCommit = vi.fn()
      render(<Harness onCommit={onCommit} />)
      hue().focus()
      await user.keyboard('{ArrowRight}')
      expect(onCommit).not.toHaveBeenCalled()
      await user.tab()
      expect(onCommit).toHaveBeenCalledTimes(1)
    })
  })

  describe('with the recent colors', () => {
    it('shows nothing when there are none', () => {
      render(<Harness />)
      expect(screen.queryByRole('group', { name: 'Recent colors' })).not.toBeInTheDocument()
    })

    it('shows them, takes one, and marks the one in use', async () => {
      const user = userEvent.setup()
      render(<Harness start="#112233" recent={['#112233', '#445566']} />)
      expect(screen.getByRole('button', { name: '#112233' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await user.click(screen.getByRole('button', { name: '#445566' }))
      expect(value()).toBe('#445566')
      expect(screen.getByRole('button', { name: '#445566' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(screen.getByRole('button', { name: '#112233' })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
    })
  })

  describe('with the eyedropper', () => {
    it('is not offered when the system cannot do it', () => {
      render(<Harness />)
      expect(screen.queryByRole('button', { name: 'Pick a color from the screen' })).toBeNull()
    })

    it('takes the color the user points at on the screen', async () => {
      const user = userEvent.setup()
      const onCommit = vi.fn()
      class FakeEyeDropper {
        open = async () => ({ sRGBHex: '#A1B2C3' })
      }
      ;(window as unknown as { EyeDropper: unknown }).EyeDropper = FakeEyeDropper
      render(<Harness onCommit={onCommit} />)
      await user.click(screen.getByRole('button', { name: 'Pick a color from the screen' }))
      await vi.waitFor(() => expect(value()).toBe('#a1b2c3'))
      expect(onCommit).toHaveBeenCalledWith('#a1b2c3')
    })

    it('does nothing when the user cancels', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      class CancelledEyeDropper {
        open = async () => {
          throw new DOMException('cancelled', 'AbortError')
        }
      }
      ;(window as unknown as { EyeDropper: unknown }).EyeDropper = CancelledEyeDropper
      render(<Harness onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: 'Pick a color from the screen' }))
      await act(async () => {})
      expect(onChange).not.toHaveBeenCalled()
      expect(value()).toBe('#ff0000')
    })
  })
})
