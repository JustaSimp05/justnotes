import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { TextField } from './TextField'

describe('TextField', () => {
  it('links the label to the input', () => {
    render(<TextField label="Title" />)
    expect(screen.getByLabelText('Title')).toBeInTheDocument()
  })

  it('lets the user type', async () => {
    const user = userEvent.setup()
    render(<TextField label="Title" />)
    await user.type(screen.getByLabelText('Title'), 'Groceries')
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries')
  })

  it('shows a hint and links it to the input', () => {
    render(<TextField label="Title" hint="Give your note a name" />)
    expect(screen.getByLabelText('Title')).toHaveAccessibleDescription('Give your note a name')
  })

  it('shows the error instead of the hint and marks the input as invalid', () => {
    render(<TextField label="Title" hint="Give your note a name" error="Title is required" />)
    const input = screen.getByLabelText('Title')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Title is required')
    expect(screen.queryByText('Give your note a name')).not.toBeInTheDocument()
  })

  it('is not marked as invalid when there is no error', () => {
    render(<TextField label="Title" />)
    expect(screen.getByLabelText('Title')).not.toHaveAttribute('aria-invalid')
  })
})

describe('TextField with the label hidden', () => {
  it('keeps the label for screen readers and shows it as the placeholder', () => {
    render(<TextField label="Title" hideLabel />)
    const field = screen.getByLabelText('Title')
    expect(field).toHaveAttribute('placeholder', 'Title')
    expect(screen.getByText('Title', { selector: 'label' })).toHaveClass('sr-only')
  })
})
