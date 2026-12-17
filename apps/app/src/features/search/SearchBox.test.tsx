import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { searchLabels } from '../../test/searchLabels'
import { SearchBox } from './SearchBox'

function Harness({ onShortcut }: { onShortcut?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <SearchBox value={value} labels={searchLabels} onChange={setValue} onShortcut={onShortcut} />
  )
}

describe('SearchBox', () => {
  it('shows the shortcut in its tooltip', () => {
    render(<Harness />)
    expect(screen.getByRole('searchbox')).toHaveAttribute('title', 'Search notes (Ctrl+F)')
  })

  it('takes the focus with Ctrl+F, instead of the search of the browser', async () => {
    const onShortcut = vi.fn()
    render(<Harness onShortcut={onShortcut} />)
    const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true })
    document.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(onShortcut).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
  })

  it('also answers to Cmd+F, and selects what was typed', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('searchbox'), 'milk')
    screen.getByRole('searchbox').blur()
    fireEvent.keyDown(document, { key: 'F', metaKey: true })
    await vi.waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
    const box = screen.getByRole('searchbox') as HTMLInputElement
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, 4])
  })

  it('leaves other keys and other combinations alone', () => {
    const onShortcut = vi.fn()
    render(<Harness onShortcut={onShortcut} />)
    for (const init of [
      { key: 'f' },
      { key: 'g', ctrlKey: true },
      { key: 'f', ctrlKey: true, shiftKey: true },
      { key: 'f', ctrlKey: true, altKey: true },
    ]) {
      const event = new KeyboardEvent('keydown', { ...init, cancelable: true })
      document.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(onShortcut).not.toHaveBeenCalled()
  })

  it('does nothing while a dialog is open', () => {
    const onShortcut = vi.fn()
    render(
      <>
        <div role="dialog" />
        <Harness onShortcut={onShortcut} />
      </>,
    )
    const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true })
    document.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(onShortcut).not.toHaveBeenCalled()
  })

  it('stops listening when it is removed', () => {
    const onShortcut = vi.fn()
    const { unmount } = render(<Harness onShortcut={onShortcut} />)
    unmount()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }))
    expect(onShortcut).not.toHaveBeenCalled()
  })
})
