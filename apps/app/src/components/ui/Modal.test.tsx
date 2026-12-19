import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './Modal'

describe('Modal', () => {
  it('does not render its content while closed', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Delete note">
        Are you sure?
      </Modal>,
    )
    expect(screen.queryByText('Are you sure?')).not.toBeInTheDocument()
  })

  it('shows the title and the content when open', () => {
    render(
      <Modal open onClose={() => {}} title="Delete note">
        Are you sure?
      </Modal>,
    )
    expect(screen.getByRole('dialog', { name: 'Delete note' })).toBeInTheDocument()
    expect(screen.getByText('Are you sure?')).toBeInTheDocument()
  })

  it('renders the footer actions', () => {
    render(
      <Modal open onClose={() => {}} title="Delete note" footer={<button>Confirm</button>}>
        Are you sure?
      </Modal>,
    )
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument()
  })

  it('calls onClose when the backdrop is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Modal open onClose={onClose} title="Delete note">
        Are you sure?
      </Modal>,
    )
    await user.click(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not call onClose when the content is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Modal open onClose={onClose} title="Delete note">
        Are you sure?
      </Modal>,
    )
    await user.click(screen.getByText('Are you sure?'))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('calls onClose when the browser closes the dialog, for example with Escape', () => {
    const onClose = vi.fn()
    render(
      <Modal open onClose={onClose} title="Delete note">
        Are you sure?
      </Modal>,
    )
    fireEvent(screen.getByRole('dialog'), new Event('close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not call onClose when the parent closes it', () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <Modal open onClose={onClose} title="Delete note">
        Are you sure?
      </Modal>,
    )
    rerender(
      <Modal open={false} onClose={onClose} title="Delete note">
        Are you sure?
      </Modal>,
    )
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('Modal scroll', () => {
  it('lets a normal window scroll when it is asked to', () => {
    render(
      <Modal open onClose={vi.fn()} title="Long" scroll>
        content
      </Modal>,
    )
    expect(screen.getByRole('dialog', { name: 'Long' })).toHaveClass('overflow-y-auto')
  })

  it('does not scroll by default', () => {
    render(
      <Modal open onClose={vi.fn()} title="Short">
        content
      </Modal>,
    )
    expect(screen.getByRole('dialog', { name: 'Short' })).not.toHaveClass('overflow-y-auto')
  })
})
