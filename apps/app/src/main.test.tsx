import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createSettingsStore } from './features/settings/settingsStore'

afterEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('the start of the app', () => {
  it(
    'draws the app once the texts of the language of the device are read',
    { timeout: 20000 },
    async () => {
      // jsdom says the device is in English, so the texts have to be read before the first screen.
      createSettingsStore(window.localStorage).set('language', 'system')
      const root = document.createElement('div')
      root.id = 'root'
      document.body.append(root)

      await import('./main')

      // The first load of the whole app takes a while here.
      const button = await screen.findByRole('button', { name: 'New note' }, { timeout: 10000 })
      expect(button).toBeInTheDocument()
    },
  )
})
