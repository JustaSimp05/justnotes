import { render, screen } from '@testing-library/react'
import { act, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '../AppLayout'
import { Modal } from '../ui/Modal'
import { runBack } from './backStack'

function onPhone(phone: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: phone }))
}

afterEach(() => vi.unstubAllGlobals())

function Screen() {
  const [open, setOpen] = useState(true)
  return (
    <AppLayout menuLabel="Menu" sidebar={<p>The list</p>}>
      <Modal open={open} onClose={() => setOpen(false)} title="Window">
        <button type="button" onClick={() => setOpen(true)}>
          content
        </button>
      </Modal>
    </AppLayout>
  )
}

const menu = () => screen.getByRole('button', { name: 'Menu' })
const back = () => {
  let handled = false
  act(() => {
    handled = runBack()
  })
  return handled
}

describe('the back button', () => {
  it('closes the window, then shows the list, and then has nothing left', () => {
    onPhone(true)
    render(<Screen />)

    expect(back()).toBe(true)
    expect(screen.queryByText('content')).not.toBeInTheDocument()
    expect(menu()).toHaveAttribute('aria-expanded', 'false')

    expect(back()).toBe(true)
    expect(menu()).toHaveAttribute('aria-expanded', 'true')

    expect(back()).toBe(false)
  })

  it('has nothing to show on a wide screen, where the list is always there', () => {
    onPhone(false)
    render(<Screen />)
    back()
    expect(back()).toBe(false)
  })
})
