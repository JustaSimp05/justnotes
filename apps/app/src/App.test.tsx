import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import { SettingsProvider } from './features/settings/SettingsProvider'
import { createSettingsStore } from './features/settings/settingsStore'

function storeWith(language?: 'es' | 'en' | 'system') {
  const data = new Map<string, string>()
  const store = createSettingsStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  })
  if (language) store.set('language', language)
  return store
}

afterEach(() => {
  document.documentElement.removeAttribute('lang')
  document.documentElement.removeAttribute('dir')
})

describe('App', () => {
  it('renders the notes screen inside the app layout', async () => {
    render(<App />)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Nueva nota' })).toBeInTheDocument()
  })

  it('is in Spanish until another language is chosen', async () => {
    render(
      <SettingsProvider store={storeWith()}>
        <App />
      </SettingsProvider>,
    )
    expect(await screen.findByRole('button', { name: 'Nueva nota' })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', 'es')
  })

  it('shows the app in the language that was chosen', async () => {
    render(
      <SettingsProvider store={storeWith('en')}>
        <App />
      </SettingsProvider>,
    )
    expect(await screen.findByRole('button', { name: 'New note' })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
  })

  it('follows the language of the device with "system"', async () => {
    // jsdom says the device is in English.
    render(
      <SettingsProvider store={storeWith('system')}>
        <App />
      </SettingsProvider>,
    )
    expect(await screen.findByRole('button', { name: 'New note' })).toBeInTheDocument()
  })
})
