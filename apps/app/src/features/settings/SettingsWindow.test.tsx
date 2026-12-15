import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import { createSettingsStore } from './settingsStore'
import { SettingsWindow } from './SettingsWindow'
import { SettingsProvider } from './SettingsProvider'
import { useApplyAppearance } from './useSettings'

function memoryStore() {
  const data = new Map<string, string>()
  return createSettingsStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  })
}

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  useApplyAppearance()
  return <SettingsWindow open onClose={onClose} labels={settingsLabels} />
}

function renderWindow(onClose?: () => void) {
  const store = memoryStore()
  render(
    <SettingsProvider store={store}>
      <Harness onClose={onClose} />
    </SettingsProvider>,
  )
  return store
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-text-size')
})

describe('SettingsWindow', () => {
  it('does not show anything while it is closed', () => {
    render(
      <SettingsProvider store={memoryStore()}>
        <SettingsWindow open={false} onClose={() => {}} labels={settingsLabels} />
      </SettingsProvider>,
    )
    expect(screen.queryByText('Theme')).not.toBeInTheDocument()
  })

  it('lists the sections and shows the appearance one', () => {
    renderWindow()
    expect(screen.getByRole('button', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument()
  })

  it('follows the device by default', () => {
    renderWindow()
    expect(screen.getByRole('radio', { name: /Like the device/ })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('applies and saves the theme that is chosen', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('radio', { name: /Dark/ }))

    expect(screen.getByRole('radio', { name: /Dark/ })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(store.getSnapshot().theme?.value).toBe('dark')

    await userEvent.click(screen.getByRole('radio', { name: /Like the device/ }))
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('uses the normal text size by default', () => {
    renderWindow()
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-text-size')
  })

  it('applies and saves the text size that is chosen', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('radio', { name: 'Large' }))

    expect(document.documentElement).toHaveAttribute('data-text-size', 'large')
    expect(store.getSnapshot().textSize?.value).toBe('large')
    // The theme is not touched by it.
    expect(store.getSnapshot().theme).toBeUndefined()

    await userEvent.click(screen.getByRole('radio', { name: 'Normal' }))
    expect(document.documentElement).not.toHaveAttribute('data-text-size')
  })

  it('closes with the close button', async () => {
    const onClose = vi.fn()
    renderWindow(onClose)
    // There is one close button per layout; the stylesheet shows only one of them.
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes when the dark area around the window is clicked, but not when its content is', async () => {
    const onClose = vi.fn()
    renderWindow(onClose)
    await userEvent.click(screen.getByRole('radiogroup', { name: 'Theme' }))
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
