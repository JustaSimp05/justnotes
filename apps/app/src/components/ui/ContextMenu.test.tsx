import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from './ContextMenu'
import type { MenuItem } from './ContextMenu'

function makeHandlers() {
  return {
    onClose: vi.fn(),
    onRename: vi.fn(),
    onNoFolder: vi.fn(),
    onWork: vi.fn(),
    onDelete: vi.fn(),
  }
}

type Handlers = ReturnType<typeof makeHandlers>

function makeItems(handlers: Handlers): MenuItem[] {
  return [
    { id: 'rename', label: 'Rename', onSelect: handlers.onRename },
    {
      id: 'move',
      label: 'Move to',
      items: [
        { id: 'none', label: 'No folder', checked: true, onSelect: handlers.onNoFolder },
        { id: 'work', label: 'Work', checked: false, onSelect: handlers.onWork },
      ],
    },
    {
      id: 'delete',
      label: 'Delete',
      danger: true,
      separatorBefore: true,
      onSelect: handlers.onDelete,
    },
  ]
}

function renderMenu(items?: MenuItem[]) {
  const handlers = makeHandlers()
  const view = render(
    <ContextMenu
      open
      x={120}
      y={60}
      items={items ?? makeItems(handlers)}
      label="Note options"
      onClose={handlers.onClose}
    />,
  )
  return { ...view, ...handlers }
}

describe('ContextMenu', () => {
  it('renders nothing when it is closed', () => {
    const handlers = makeHandlers()
    render(
      <ContextMenu
        open={false}
        x={120}
        y={60}
        items={makeItems(handlers)}
        label="Note options"
        onClose={handlers.onClose}
      />,
    )
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('draws the menu in the document body, outside the component tree', async () => {
    const { container } = renderMenu()
    expect(await screen.findByRole('menu', { name: 'Note options' })).toBeInTheDocument()
    expect(container).toBeEmptyDOMElement()
  })

  it('places the menu at the given position', async () => {
    renderMenu()
    const menu = await screen.findByRole('menu', { name: 'Note options' })
    expect(menu.parentElement).toHaveStyle({ left: '120px', top: '60px' })
  })

  it('shows the items as menu items, with a separator and a submenu mark', async () => {
    renderMenu()
    await screen.findByRole('menu', { name: 'Note options' })
    expect(screen.getAllByRole('menuitem')).toHaveLength(3)
    expect(screen.getByRole('menuitem', { name: 'Move to' })).toHaveAttribute(
      'aria-haspopup',
      'menu',
    )
    expect(screen.getByRole('separator')).toBeInTheDocument()
  })

  it('focuses the first item when it opens', async () => {
    renderMenu()
    expect(await screen.findByRole('menuitem', { name: 'Rename' })).toHaveFocus()
  })

  it('runs the action and closes when an item is chosen', async () => {
    const user = userEvent.setup()
    const { onRename, onClose } = renderMenu()
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }))
    expect(onRename).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not run a disabled item', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const { onClose } = renderMenu([{ id: 'a', label: 'Locked', disabled: true, onSelect }])
    const item = await screen.findByRole('menuitem', { name: 'Locked' })
    expect(item).toBeDisabled()
    await user.click(item)
    expect(onSelect).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes with Escape', async () => {
    const user = userEvent.setup()
    const { onClose } = renderMenu()
    await screen.findByRole('menu', { name: 'Note options' })
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes with Tab', async () => {
    const user = userEvent.setup()
    const { onClose } = renderMenu()
    await screen.findByRole('menu', { name: 'Note options' })
    await user.keyboard('{Tab}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes when the user clicks outside', async () => {
    const user = userEvent.setup()
    const { onClose } = renderMenu()
    await screen.findByRole('menu', { name: 'Note options' })
    await user.click(document.body)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('stays open when the user clicks inside the menu but not on an item', async () => {
    const user = userEvent.setup()
    const { onClose } = renderMenu()
    await user.click(await screen.findByRole('menu', { name: 'Note options' }))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes when the window is resized', async () => {
    const { onClose } = renderMenu()
    await screen.findByRole('menu', { name: 'Note options' })
    fireEvent.resize(window)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  describe('keeping the focus where it was (touch from a text editor)', () => {
    function renderKeepFocus() {
      const handlers = makeHandlers()
      render(
        <>
          <input aria-label="Text" autoFocus />
          <ContextMenu
            open
            x={10}
            y={10}
            items={makeItems(handlers)}
            label="Note options"
            keepFocus
            onClose={handlers.onClose}
          />
        </>,
      )
      return handlers
    }

    it('does not take the focus when it opens', () => {
      renderKeepFocus()
      expect(screen.getByLabelText('Text')).toHaveFocus()
    })

    it('does not take the focus when an item is pressed', async () => {
      const user = userEvent.setup()
      const handlers = renderKeepFocus()
      screen.getByLabelText('Text').focus()
      await user.click(screen.getByRole('menuitem', { name: 'Rename' }))
      expect(handlers.onRename).toHaveBeenCalledTimes(1)
      expect(screen.getByLabelText('Text')).toHaveFocus()
    })

    it('stays open when only the height changes, like when the phone keyboard opens', () => {
      const handlers = renderKeepFocus()
      const height = window.innerHeight
      window.innerHeight = height - 300
      fireEvent.resize(window)
      window.innerHeight = height
      expect(handlers.onClose).not.toHaveBeenCalled()
    })

    it('closes when the width changes', () => {
      const handlers = renderKeepFocus()
      const width = window.innerWidth
      window.innerWidth = width + 200
      fireEvent.resize(window)
      window.innerWidth = width
      expect(handlers.onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('moves the focus with the arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    renderMenu()
    const rename = await screen.findByRole('menuitem', { name: 'Rename' })
    const move = screen.getByRole('menuitem', { name: 'Move to' })
    const remove = screen.getByRole('menuitem', { name: 'Delete' })
    expect(rename).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(move).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(remove).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(rename).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(remove).toHaveFocus()
    await user.keyboard('{Home}')
    expect(rename).toHaveFocus()
    await user.keyboard('{End}')
    expect(remove).toHaveFocus()
  })

  it('opens a submenu with a click and marks the checked choice', async () => {
    const user = userEvent.setup()
    renderMenu()
    await user.click(await screen.findByRole('menuitem', { name: 'Move to' }))
    const submenu = await screen.findByRole('menu', { name: 'Move to' })
    expect(within(submenu).getByRole('menuitemradio', { name: 'No folder' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(submenu).getByRole('menuitemradio', { name: 'Work' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  it('runs a submenu action and closes the whole menu', async () => {
    const user = userEvent.setup()
    const { onWork, onClose } = renderMenu()
    await user.click(await screen.findByRole('menuitem', { name: 'Move to' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Work' }))
    expect(onWork).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('opens the submenu with ArrowRight and closes it with ArrowLeft', async () => {
    const user = userEvent.setup()
    renderMenu()
    const move = await screen.findByRole('menuitem', { name: 'Move to' })
    await user.keyboard('{ArrowDown}')
    expect(move).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    await screen.findByRole('menu', { name: 'Move to' })
    expect(screen.getByRole('menuitemradio', { name: 'No folder' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.queryByRole('menu', { name: 'Move to' })).not.toBeInTheDocument()
    expect(move).toHaveFocus()
  })

  it('gives the focus back to the element that had it before opening', async () => {
    const handlers = makeHandlers()
    const items = makeItems(handlers)
    function Page({ open }: { open: boolean }) {
      return (
        <>
          <button type="button">Trigger</button>
          <ContextMenu
            open={open}
            x={120}
            y={60}
            items={items}
            label="Note options"
            onClose={handlers.onClose}
          />
        </>
      )
    }
    const { rerender } = render(<Page open={false} />)
    const trigger = screen.getByRole('button', { name: 'Trigger' })
    trigger.focus()
    rerender(<Page open />)
    expect(await screen.findByRole('menuitem', { name: 'Rename' })).toHaveFocus()
    rerender(<Page open={false} />)
    expect(trigger).toHaveFocus()
  })
})
