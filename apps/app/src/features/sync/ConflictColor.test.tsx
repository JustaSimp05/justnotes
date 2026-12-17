import 'fake-indexeddb/auto'
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { changeFolderColor } from '../folders/folderColorActions'
import { addFolder } from '../folders/operations'
import { deleteFolder } from '../folders/operations'
import { db } from '../notes/db'
import { SettingsProvider } from '../settings/SettingsProvider'
import { createSettingsStore } from '../settings/settingsStore'
import { applyConflictHue } from '../colors/conflictColor'
import { ConflictColor } from './ConflictColor'

const hue = () => document.documentElement.getAttribute('data-conflict-hue')

function renderRunner() {
  const data = new Map<string, string>()
  const store = createSettingsStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  })
  return {
    store,
    ...render(
      <SettingsProvider store={store}>
        <ConflictColor />
      </SettingsProvider>,
    ),
  }
}

beforeEach(async () => {
  await db.table('folders').clear()
})

afterEach(() => applyConflictHue(null))

describe('ConflictColor', () => {
  it('shows nothing', () => {
    const { container } = renderRunner()
    expect(container).toBeEmptyDOMElement()
  })

  it('leaves conflicts yellow while no folder looks yellow', async () => {
    const folder = await addFolder({ name: 'Work' })
    await changeFolderColor(folder.id, '#2563eb')
    renderRunner()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(hue()).toBeNull()
  })

  it('changes the color of conflicts when a folder is yellow', async () => {
    const folder = await addFolder({ name: 'Sun' })
    await changeFolderColor(folder.id, '#facc15')
    renderRunner()
    await waitFor(() => expect(hue()).not.toBeNull())
  })

  it('follows the folders: it changes when one turns yellow and goes back when it does not', async () => {
    const folder = await addFolder({ name: 'Work' })
    await changeFolderColor(folder.id, '#2563eb')
    renderRunner()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(hue()).toBeNull()
    await act(async () => {
      await changeFolderColor(folder.id, '#eab308')
    })
    await waitFor(() => expect(hue()).not.toBeNull())
    await act(async () => {
      await changeFolderColor(folder.id, '#16a34a')
    })
    await waitFor(() => expect(hue()).toBeNull())
  })

  it('goes back to yellow when the yellow folder is deleted', async () => {
    const folder = await addFolder({ name: 'Sun' })
    await changeFolderColor(folder.id, '#facc15')
    renderRunner()
    await waitFor(() => expect(hue()).not.toBeNull())
    await act(async () => {
      await deleteFolder(folder.id)
    })
    await waitFor(() => expect(hue()).toBeNull())
  })

  it('keeps away from the accent', async () => {
    const folder = await addFolder({ name: 'Sun' })
    await changeFolderColor(folder.id, '#facc15')
    const { store } = renderRunner()
    await waitFor(() => expect(hue()).not.toBeNull())
    const first = hue()
    act(() => store.set('accent', first === '142' ? 'green' : 'violet'))
    await waitFor(() => expect(hue()).not.toBe(first))
  })

  it('puts the yellow back when it is removed from the page', async () => {
    const folder = await addFolder({ name: 'Sun' })
    await changeFolderColor(folder.id, '#facc15')
    const { unmount } = renderRunner()
    await waitFor(() => expect(hue()).not.toBeNull())
    unmount()
    expect(hue()).toBeNull()
  })
})
