import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TabBar } from './TabBar'

const labels = {
  list: 'Open notes',
  untitled: 'Untitled',
  close: (title: string) => `Close tab "${title}"`,
  closeKey: 'Del',
}
const tabs = [
  { key: 'note:a', title: 'Alpha' },
  { key: 'note:b', title: '  ' },
  { key: 'note:c', title: 'Gamma' },
]

function setup(activeKey: string | null = 'note:a') {
  const onSelect = vi.fn()
  const onClose = vi.fn()
  render(
    <TabBar
      tabs={tabs}
      activeKey={activeKey}
      labels={labels}
      onSelect={onSelect}
      onClose={onClose}
    />,
  )
  return { onSelect, onClose }
}

describe('TabBar', () => {
  it('shows every tab by its title, with a name for the empty ones, and marks the one shown', () => {
    setup('note:c')
    expect(screen.getByRole('tablist', { name: 'Open notes' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Alpha',
      'Untitled',
      'Gamma',
    ])
    expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('aria-selected', 'false')
  })

  it('shows a tab when it is clicked', async () => {
    const { onSelect } = setup()
    await userEvent.click(screen.getByRole('tab', { name: 'Gamma' }))
    expect(onSelect).toHaveBeenCalledWith('note:c')
  })

  it('closes a tab with its own button, which says the key in its tooltip', async () => {
    const { onClose, onSelect } = setup()
    const close = screen.getByRole('button', { name: 'Close tab "Gamma"' })
    expect(close).toHaveAttribute('title', 'Close tab "Gamma" (Del)')
    await userEvent.click(close)
    expect(onClose).toHaveBeenCalledWith('note:c')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('moves between the tabs with the arrow keys, Home and End', async () => {
    const { onSelect } = setup()
    screen.getByRole('tab', { name: 'Alpha' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(onSelect).toHaveBeenLastCalledWith('note:b')
    await userEvent.keyboard('{End}')
    expect(onSelect).toHaveBeenLastCalledWith('note:c')
    await userEvent.keyboard('{Home}')
    expect(onSelect).toHaveBeenLastCalledWith('note:a')
    await userEvent.keyboard('{ArrowLeft}')
    expect(onSelect).toHaveBeenLastCalledWith('note:c')
  })

  it('closes the focused tab with the Delete key', async () => {
    const { onClose } = setup()
    screen.getByRole('tab', { name: 'Alpha' }).focus()
    await userEvent.keyboard('{Delete}')
    expect(onClose).toHaveBeenCalledWith('note:a')
  })

  it('lets only the tab shown be reached with the Tab key', () => {
    setup('note:b')
    expect(screen.getByRole('tab', { name: 'Untitled' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('tabindex', '-1')
  })
})

describe('TabBar icons', () => {
  it('shows the picture of a tab that has one before its title', () => {
    render(
      <TabBar
        tabs={[{ key: 'schedule:s', title: 'Semester', icon: <svg data-testid="icon" /> }]}
        activeKey="schedule:s"
        labels={labels}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('tab', { name: 'Semester' })).toContainElement(
      screen.getByTestId('icon'),
    )
  })
})
