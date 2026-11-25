import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AppLayout } from './AppLayout'

function renderLayout() {
  return render(
    <AppLayout menuLabel="Open menu" sidebar={<nav>Sidebar content</nav>}>
      Main content
    </AppLayout>,
  )
}

describe('AppLayout', () => {
  it('renders the sidebar and the main content', () => {
    renderLayout()
    expect(screen.getByText('Sidebar content')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('Main content')
  })

  it('opens the sidebar with the menu button', async () => {
    const user = userEvent.setup()
    renderLayout()
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes the sidebar with Escape', async () => {
    const user = userEvent.setup()
    renderLayout()
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    await user.click(menuButton)
    await user.keyboard('{Escape}')
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  })

  it('gives the sidebar a function to close itself', async () => {
    const user = userEvent.setup()
    render(
      <AppLayout
        menuLabel="Open menu"
        sidebar={({ closeSidebar }) => <button onClick={closeSidebar}>Close from sidebar</button>}
      >
        Main content
      </AppLayout>,
    )
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('button', { name: 'Close from sidebar' }))
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  })
})
