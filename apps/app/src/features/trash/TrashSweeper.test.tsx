import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { purgeExpiredNotes } from '../notes/operations'
import { TrashSweeper } from './TrashSweeper'

vi.mock('../notes/operations', () => ({
  purgeExpiredNotes: vi.fn(async () => 0),
}))

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(purgeExpiredNotes).mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('TrashSweeper', () => {
  it('shows nothing', () => {
    const { container } = render(<TrashSweeper />)
    expect(container).toBeEmptyDOMElement()
  })

  it('sweeps the trash when the app opens', () => {
    render(<TrashSweeper />)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(1)
  })

  it('sweeps again every hour while the app stays open', () => {
    render(<TrashSweeper />)
    vi.advanceTimersByTime(59 * 60 * 1000)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60 * 1000)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(2 * 60 * 60 * 1000)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(4)
  })

  it('stops when it is removed', () => {
    const { unmount } = render(<TrashSweeper />)
    unmount()
    vi.advanceTimersByTime(5 * 60 * 60 * 1000)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(1)
  })

  it('does not break when sweeping fails', async () => {
    vi.mocked(purgeExpiredNotes).mockRejectedValueOnce(new Error('db closed'))
    render(<TrashSweeper />)
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000)
    expect(purgeExpiredNotes).toHaveBeenCalledTimes(2)
  })
})
