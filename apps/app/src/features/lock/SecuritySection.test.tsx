import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import { LockProvider } from './LockProvider'
import { LOCK_STORAGE_KEY } from './lockStorage'
import type { LockStorage } from './lockStorage'
import { createLockStore } from './lockStore'
import { SecuritySection } from './SecuritySection'

const labels = settingsLabels.security

function memoryStorage(): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

async function renderSection(options: { pin?: string } = {}) {
  const storage = memoryStorage()
  const store = createLockStore(storage, { iterations: 1000 })
  if (options.pin) await store.setPin(options.pin)
  render(
    <LockProvider store={store}>
      <SecuritySection labels={labels} />
    </LockProvider>,
  )
  return { store, storage }
}

describe('SecuritySection', () => {
  it('says the app is not locked when there is no PIN, and offers to set one', async () => {
    await renderSection()
    expect(screen.getByText(labels.statusOff)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Set PIN' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change PIN' })).not.toBeInTheDocument()
  })

  it('tells what the PIN does not do', async () => {
    await renderSection()
    expect(screen.getByText(labels.notice)).toBeInTheDocument()
  })

  describe('setting the PIN', () => {
    async function openForm() {
      const parts = await renderSection()
      await userEvent.click(screen.getByRole('button', { name: 'Set PIN' }))
      return parts
    }

    it('sets it, and the section then says the app asks for it', async () => {
      const { store, storage } = await openForm()
      await userEvent.type(screen.getByLabelText('New PIN'), '4821')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '4821')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText(labels.statusOn)).toBeInTheDocument()
      expect(store.getSnapshot().config).not.toBeNull()
      expect(storage.data.get(LOCK_STORAGE_KEY)).not.toContain('4821')
      expect(screen.getByRole('button', { name: 'Change PIN' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Remove PIN' })).toBeInTheDocument()
    })

    it('refuses a PIN that is too short', async () => {
      const { store } = await openForm()
      await userEvent.type(screen.getByLabelText('New PIN'), '12')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '12')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.invalid)).toBeInTheDocument()
      expect(store.getSnapshot().config).toBeNull()
    })

    it('refuses two PINs that are not the same', async () => {
      const { store } = await openForm()
      await userEvent.type(screen.getByLabelText('New PIN'), '4821')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '4822')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.mismatch)).toBeInTheDocument()
      expect(store.getSnapshot().config).toBeNull()
    })

    it('takes only digits', async () => {
      await openForm()
      await userEvent.type(screen.getByLabelText('New PIN'), 'ab12cd34')
      expect(screen.getByLabelText('New PIN')).toHaveValue('1234')
    })

    it('closes the form without a PIN when the user cancels', async () => {
      const { store } = await openForm()
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.getByRole('button', { name: 'Set PIN' })).toBeInTheDocument()
      expect(store.getSnapshot().config).toBeNull()
    })
  })

  describe('changing the PIN', () => {
    async function openForm() {
      const parts = await renderSection({ pin: '4821' })
      await userEvent.click(screen.getByRole('button', { name: 'Change PIN' }))
      return parts
    }

    it('needs the current PIN', async () => {
      const { store } = await openForm()
      await userEvent.type(screen.getByLabelText('Current PIN'), '0000')
      await userEvent.type(screen.getByLabelText('New PIN'), '1111')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '1111')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.wrong)).toBeInTheDocument()
      // The form stays open and nothing changed.
      expect(screen.getByLabelText('New PIN')).toBeInTheDocument()
      expect(await store.unlock('4821')).toEqual({ ok: true })
    })

    it('changes it when the current one is right', async () => {
      const { store } = await openForm()
      await userEvent.type(screen.getByLabelText('Current PIN'), '4821')
      await userEvent.type(screen.getByLabelText('New PIN'), '1111')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '1111')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByRole('button', { name: 'Change PIN' })).toBeInTheDocument()
      expect(await store.unlock('1111')).toEqual({ ok: true })
    })

    it('says how long to wait when there were too many failures', async () => {
      const { store } = await openForm()
      for (let index = 0; index < 5; index += 1) await store.unlock('0000')
      await userEvent.type(screen.getByLabelText('Current PIN'), '4821')
      await userEvent.type(screen.getByLabelText('New PIN'), '1111')
      await userEvent.type(screen.getByLabelText('Repeat the PIN'), '1111')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(labels.errors.waiting(10))).toBeInTheDocument()
    })
  })

  describe('removing the PIN', () => {
    async function openForm() {
      const parts = await renderSection({ pin: '4821' })
      await userEvent.click(screen.getByRole('button', { name: 'Remove PIN' }))
      return parts
    }

    it('needs the current PIN', async () => {
      const { store } = await openForm()
      await userEvent.type(screen.getByLabelText('Current PIN'), '0000')
      await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
      expect(await screen.findByText(labels.errors.wrong)).toBeInTheDocument()
      expect(store.getSnapshot().config).not.toBeNull()
    })

    it('takes the lock off when the current PIN is right', async () => {
      const { store, storage } = await openForm()
      await userEvent.type(screen.getByLabelText('Current PIN'), '4821')
      await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
      expect(await screen.findByText(labels.statusOff)).toBeInTheDocument()
      expect(store.getSnapshot().config).toBeNull()
      expect(storage.data.has(LOCK_STORAGE_KEY)).toBe(false)
    })
  })
})
