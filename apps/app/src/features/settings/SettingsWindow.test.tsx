import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_VERSION } from '../../appVersion'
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

// jsdom has no matchMedia: this fakes a computer (a mouse) or a phone (a finger).
function setDevice(kind: 'computer' | 'phone') {
  window.matchMedia = ((query: string) => ({
    matches: kind === 'computer',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  // @ts-expect-error jsdom does not define it: back to the original state.
  delete window.matchMedia
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-text-size')
  document.documentElement.removeAttribute('data-accent')
  document.documentElement.removeAttribute('data-editor-font')
  document.documentElement.removeAttribute('data-editor-width')
  document.documentElement.removeAttribute('data-ui-size')
  document.documentElement.removeAttribute('data-motion')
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

  it('applies and saves the editor font that is chosen', async () => {
    const store = renderWindow()
    expect(screen.getByRole('radio', { name: 'Sans-serif' })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-editor-font')

    await userEvent.click(screen.getByRole('radio', { name: 'Serif' }))
    expect(document.documentElement).toHaveAttribute('data-editor-font', 'serif')
    expect(store.getSnapshot().editorFont?.value).toBe('serif')

    await userEvent.click(screen.getByRole('radio', { name: 'Sans-serif' }))
    expect(document.documentElement).not.toHaveAttribute('data-editor-font')
  })

  it('applies and saves the editor width that is chosen', async () => {
    const store = renderWindow()
    expect(screen.getByRole('radio', { name: 'Wide' })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-editor-width')

    await userEvent.click(screen.getByRole('radio', { name: 'Narrow' }))
    expect(document.documentElement).toHaveAttribute('data-editor-width', 'narrow')
    expect(store.getSnapshot().editorWidth?.value).toBe('narrow')
    // The text size and the font are not touched by it.
    expect(store.getSnapshot().textSize).toBeUndefined()
    expect(store.getSnapshot().editorFont).toBeUndefined()

    await userEvent.click(screen.getByRole('radio', { name: 'Wide' }))
    expect(document.documentElement).not.toHaveAttribute('data-editor-width')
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

  it('shows the keyboard shortcuts section on a computer', async () => {
    setDevice('computer')
    renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
    expect(
      screen.getByRole('heading', { name: 'Keyboard shortcuts', level: 3 }),
    ).toBeInTheDocument()
    const bold = screen.getByText('bold').closest('li')
    expect(bold).toHaveTextContent('CtrlB')
    expect(screen.getByText('Link').closest('li')).toHaveTextContent('CtrlK')
  })

  it('does not show the keyboard shortcuts section on a phone', () => {
    setDevice('phone')
    renderWindow()
    expect(screen.queryByRole('button', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument()
  })

  it('uses the red accent by default', () => {
    renderWindow()
    expect(screen.getByRole('radio', { name: 'Red' })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-accent')
  })

  it('offers every accent but yellow', () => {
    renderWindow()
    const names = screen
      .getAllByRole('radio')
      .map((radio) => radio.closest('label')?.textContent)
      .filter((name) =>
        ['Red', 'Orange', 'Green', 'Teal', 'Blue', 'Violet', 'Pink'].includes(name ?? ''),
      )
    expect(names).toHaveLength(7)
    expect(screen.queryByRole('radio', { name: /yellow/i })).not.toBeInTheDocument()
  })

  it('applies and saves the accent that is chosen', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('radio', { name: 'Blue' }))

    expect(document.documentElement).toHaveAttribute('data-accent', 'blue')
    expect(store.getSnapshot().accent?.value).toBe('blue')
    expect(store.getSnapshot().theme).toBeUndefined()

    await userEvent.click(screen.getByRole('radio', { name: 'Red' }))
    expect(document.documentElement).not.toHaveAttribute('data-accent')
  })

  it('shows the about section on a phone too, with the version of the app', async () => {
    setDevice('phone')
    renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'About' }))
    expect(screen.getByText(APP_VERSION)).toBeInTheDocument()
  })

  it('applies and saves the size of the interface that is chosen', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'Accessibility' }))
    expect(screen.getByRole('radio', { name: /Standard/ })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-ui-size')

    await userEvent.click(screen.getByRole('radio', { name: /Very big/ }))
    expect(document.documentElement).toHaveAttribute('data-ui-size', 'xlarge')
    expect(store.getSnapshot().interfaceSize?.value).toBe('xlarge')
    // The size of the text of the editor is not touched by it.
    expect(store.getSnapshot().textSize).toBeUndefined()

    await userEvent.click(screen.getByRole('radio', { name: /Standard/ }))
    expect(document.documentElement).not.toHaveAttribute('data-ui-size')
  })

  it('applies and saves the motion that is chosen', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'Accessibility' }))
    expect(screen.getByRole('radio', { name: /Like the device/ })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-motion')

    await userEvent.click(screen.getByRole('radio', { name: /Reduced/ }))
    expect(document.documentElement).toHaveAttribute('data-motion', 'reduced')
    expect(store.getSnapshot().motion?.value).toBe('reduced')

    await userEvent.click(screen.getByRole('radio', { name: /Full/ }))
    expect(document.documentElement).toHaveAttribute('data-motion', 'full')

    await userEvent.click(screen.getByRole('radio', { name: /Like the device/ }))
    expect(document.documentElement).not.toHaveAttribute('data-motion')
  })

  it('changes the order of the list of notes and what each note shows', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'Notes' }))

    expect(screen.getByRole('radio', { name: /Last edited/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Title only/ })).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: /Title \(A–Z\)/ }))
    expect(store.getSnapshot().noteSort?.value).toBe('title')
    await userEvent.click(screen.getByRole('radio', { name: /Date created/ }))
    expect(store.getSnapshot().noteSort?.value).toBe('created')

    await userEvent.click(screen.getByRole('radio', { name: /Title, date and preview/ }))
    expect(store.getSnapshot().noteListView?.value).toBe('preview')
    // The order is not touched by the layout.
    expect(store.getSnapshot().noteSort?.value).toBe('created')
  })

  it('changes the language of the app, with every language written in itself', async () => {
    const store = renderWindow()
    await userEvent.click(screen.getByRole('button', { name: 'Language' }))

    expect(screen.getByRole('radio', { name: 'Like the device' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Español' })).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: 'English' }))
    expect(store.getSnapshot().language?.value).toBe('en')

    await userEvent.click(screen.getByRole('radio', { name: 'Like the device' }))
    expect(store.getSnapshot().language?.value).toBe('system')
  })

  describe('changing a shortcut', () => {
    async function openShortcuts() {
      setDevice('computer')
      const store = renderWindow()
      await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
      return store
    }

    it('waits for the new keys and saves them', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      expect(screen.getByRole('button', { name: /Press the new keys/ })).toHaveFocus()

      await userEvent.keyboard('{Control>}{Alt>}j{/Alt}{/Control}')

      expect(store.getSnapshot().shortcuts?.value).toEqual({ bold: 'Ctrl+Alt+J' })
      const row = screen.getByText('bold').closest('li')
      expect(row).toHaveTextContent('CtrlAltJ')
    })

    it('cancels with Escape without closing the window', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Escape}')

      expect(store.getSnapshot().shortcuts).toBeUndefined()
      expect(screen.getByRole('button', { name: 'Change bold' })).toBeInTheDocument()
    })

    it('warns when another action already has the keys, and saves nothing', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}i{/Control}')

      expect(screen.getByRole('alert')).toHaveTextContent('Already used by italic.')
      expect(store.getSnapshot().shortcuts).toBeUndefined()
    })

    it('warns about a reserved combination', async () => {
      await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}c{/Control}')
      expect(screen.getByRole('alert')).toHaveTextContent('That combination is reserved.')
    })

    it('asks for Ctrl or Alt when the key is alone', async () => {
      await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('j')
      expect(screen.getByRole('alert')).toHaveTextContent('Use Ctrl or Alt with another key.')
    })

    it('waits while only modifiers are pressed', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}')
      expect(screen.getByRole('button', { name: /Press the new keys/ })).toBeInTheDocument()
      await userEvent.keyboard('{/Control}')
      expect(store.getSnapshot().shortcuts).toBeUndefined()
    })

    it('restores one shortcut, and all of them', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}{Alt>}j{/Alt}{/Control}')
      await userEvent.click(screen.getByRole('button', { name: 'Change italic' }))
      await userEvent.keyboard('{Control>}{Alt>}m{/Alt}{/Control}')
      expect(store.getSnapshot().shortcuts?.value).toEqual({
        bold: 'Ctrl+Alt+J',
        italic: 'Ctrl+Alt+M',
      })

      await userEvent.click(screen.getByRole('button', { name: 'Restore bold' }))
      expect(store.getSnapshot().shortcuts?.value).toEqual({ italic: 'Ctrl+Alt+M' })

      await userEvent.click(screen.getByRole('button', { name: 'Restore all' }))
      expect(store.getSnapshot().shortcuts?.value).toEqual({})
      expect(screen.queryByRole('button', { name: 'Restore all' })).not.toBeInTheDocument()
    })

    it('can take the keys that another action gave up', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change italic' }))
      await userEvent.keyboard('{Control>}{Alt>}m{/Alt}{/Control}')
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}i{/Control}')
      expect(store.getSnapshot().shortcuts?.value).toEqual({
        italic: 'Ctrl+Alt+M',
        bold: 'Ctrl+I',
      })
    })

    it('does not keep a shortcut that is the default again', async () => {
      const store = await openShortcuts()
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}{Alt>}j{/Alt}{/Control}')
      await userEvent.click(screen.getByRole('button', { name: 'Change bold' }))
      await userEvent.keyboard('{Control>}b{/Control}')
      expect(store.getSnapshot().shortcuts?.value).toEqual({})
    })
  })
})

describe('SettingsWindow staying in place when an option is chosen', () => {
  // jsdom has no layout, so this checks the two things that keep the window from sliding: the
  // area that scrolls holds the hidden radio buttons of the options (they move with its scroll),
  // and the window cannot be scrolled by the browser to show a focused control.
  it('keeps the hidden radio buttons inside the area that scrolls', async () => {
    setDevice('computer')
    renderWindow()
    const accent = screen.getAllByRole('radio', { name: 'Red' })[0]
    const scroller = accent.closest('.overflow-y-auto')
    expect(scroller).not.toBeNull()
    expect(scroller).toHaveClass('relative')
  })

  it('does not let the window itself be scrolled', () => {
    setDevice('computer')
    renderWindow()
    expect(screen.getByRole('dialog', { hidden: true })).toHaveClass('overflow-clip')
  })

  it('still changes the accent when an option is chosen', async () => {
    const user = userEvent.setup()
    setDevice('computer')
    renderWindow()
    await user.click(screen.getByRole('radio', { name: 'Blue' }))
    expect(document.documentElement.getAttribute('data-accent')).toBe('blue')
  })
})
