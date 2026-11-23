import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount((value) => value + 1)}>Clicks: {count}</button>
}

describe('test setup', () => {
  it('renders a component in jsdom', () => {
    render(<Counter />)
    expect(screen.getByRole('button')).toHaveTextContent('Clicks: 0')
  })

  it('handles user interaction', async () => {
    const user = userEvent.setup()
    render(<Counter />)
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toHaveTextContent('Clicks: 1')
  })
})
