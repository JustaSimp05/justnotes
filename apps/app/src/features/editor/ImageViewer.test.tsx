import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ImageViewer } from './ImageViewer'

const labels = { close: 'Close', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Whole' }

function setup() {
  const onClose = vi.fn()
  render(<ImageViewer url="blob:x" alt="Picture" labels={labels} onClose={onClose} />)
  const picture = screen.getByRole('img', { name: 'Picture' })
  return { onClose, picture }
}

const scaleOf = (picture: HTMLElement) =>
  Number(/scale\(([\d.]+)\)/.exec(picture.style.transform)?.[1])

describe('ImageViewer', () => {
  it('shows the picture in a dialog and puts the focus on the close button', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Picture' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('closes with the button and with Escape', async () => {
    const { onClose } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('zooms with the buttons, and goes back to the whole picture', async () => {
    const { picture } = setup()
    expect(scaleOf(picture)).toBe(1)
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Whole' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(scaleOf(picture)).toBeCloseTo(1.5)
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(scaleOf(picture)).toBeCloseTo(2.25)
    await userEvent.click(screen.getByRole('button', { name: 'Whole' }))
    expect(scaleOf(picture)).toBe(1)
  })

  it('does not zoom past the maximum', async () => {
    const { picture } = setup()
    for (let i = 0; i < 12; i += 1) {
      const zoomIn = screen.getByRole('button', { name: 'Zoom in' })
      if (!(zoomIn as HTMLButtonElement).disabled) await userEvent.click(zoomIn)
    }
    expect(scaleOf(picture)).toBe(6)
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled()
  })

  it('zooms with the wheel', () => {
    const { picture } = setup()
    const stage = document.querySelector('[data-viewer-stage]') as HTMLElement
    fireEvent.wheel(stage, { deltaY: -100 })
    expect(scaleOf(picture)).toBeGreaterThan(1)
    fireEvent.wheel(stage, { deltaY: 100 })
    expect(scaleOf(picture)).toBe(1)
  })

  it('zooms in and out with a double click of the mouse', () => {
    const { picture } = setup()
    const stage = document.querySelector('[data-viewer-stage]') as HTMLElement
    fireEvent.pointerDown(stage, { pointerId: 1, pointerType: 'mouse', clientX: 5, clientY: 5 })
    fireEvent.pointerUp(stage, { pointerId: 1, pointerType: 'mouse', clientX: 5, clientY: 5 })
    fireEvent.doubleClick(stage, { clientX: 5, clientY: 5 })
    expect(scaleOf(picture)).toBe(2.5)
    fireEvent.doubleClick(stage, { clientX: 5, clientY: 5 })
    expect(scaleOf(picture)).toBe(1)
  })

  it('zooms with a double tap of a finger', () => {
    const { picture } = setup()
    const stage = document.querySelector('[data-viewer-stage]') as HTMLElement
    const tap = (timeStamp: number) => {
      fireEvent.pointerDown(stage, { pointerId: 2, pointerType: 'touch', clientX: 9, clientY: 9 })
      fireEvent.pointerUp(stage, {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 9,
        clientY: 9,
        timeStamp,
      })
    }
    tap(100)
    expect(scaleOf(picture)).toBe(1)
    tap(250)
    expect(scaleOf(picture)).toBe(2.5)
  })
})
