import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useBackAction } from '../back/useBackAction'

export type MenuItem = {
  id: string
  label: string
  // A normal item runs onSelect and closes the menu.
  onSelect?: () => void
  // An item with items opens a submenu instead.
  items?: MenuItem[]
  disabled?: boolean
  danger?: boolean
  // When defined, the item is a choice: true shows a check mark.
  checked?: boolean
  separatorBefore?: boolean
}

export type ContextMenuProps = {
  open: boolean
  // Where the menu appears, in window coordinates (for example event.clientX).
  x: number
  y: number
  items: MenuItem[]
  label: string
  onClose: () => void
  // For a menu opened with a finger or the mouse from a text editor: the menu does not take the
  // focus, so the cursor stays where it is and the phone keyboard stays open. Because the keyboard
  // changes the height of the window, only a change of width closes the menu. Keyboard users open
  // the menu with the focus inside it, so they do not use this.
  keepFocus?: boolean
}

// Space kept between the menu and the edges of the window.
const EDGE = 8

const panelStyles = 'rounded-lg border border-line bg-surface-raised p-1 shadow-lg'

type OpenSubmenu = { id: string; viaKeyboard: boolean } | null

function Submenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  // Opens on the side where the text starts. When there is no room on that side, it opens on the
  // other one, or upwards when there is no room below.
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    if (rect.right > window.innerWidth - EDGE || rect.left < EDGE) {
      element.style.insetInlineStart = 'auto'
      element.style.insetInlineEnd = '100%'
      element.style.marginInlineStart = '0'
      element.style.marginInlineEnd = '0.25rem'
    }
    if (rect.bottom > window.innerHeight - EDGE) {
      element.style.top = `${window.innerHeight - EDGE - rect.bottom}px`
    }
  }, [])

  return (
    <div ref={ref} className={`absolute start-full top-0 z-10 ms-1 min-w-44 ${panelStyles}`}>
      {children}
    </div>
  )
}

type MenuListProps = {
  items: MenuItem[]
  label: string
  autoFocus: boolean
  onChoose: (item: MenuItem) => void
  onBack?: () => void
}

function MenuList({ items, label, autoFocus, onChoose, onBack }: MenuListProps) {
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())
  const latestItems = useRef(items)
  const [openSubmenu, setOpenSubmenu] = useState<OpenSubmenu>(null)
  const hasChecks = items.some((item) => item.checked !== undefined)

  useEffect(() => {
    latestItems.current = items
  })

  useEffect(() => {
    if (!autoFocus) return
    const first = latestItems.current.find((item) => !item.disabled)
    if (first) itemRefs.current.get(first.id)?.focus({ preventScroll: true })
  }, [autoFocus])

  function handleKeyDown(event: ReactKeyboardEvent<HTMLUListElement>) {
    const enabled = items.filter((item) => !item.disabled)
    const index = enabled.findIndex(
      (item) => itemRefs.current.get(item.id) === document.activeElement,
    )

    function focusAt(position: number) {
      const target = enabled[(position + enabled.length) % enabled.length]
      if (target) itemRefs.current.get(target.id)?.focus({ preventScroll: true })
    }

    switch (event.key) {
      case 'ArrowDown':
        focusAt(index + 1)
        break
      case 'ArrowUp':
        focusAt(index === -1 ? -1 : index - 1)
        break
      case 'Home':
        focusAt(0)
        break
      case 'End':
        focusAt(-1)
        break
      case 'ArrowRight': {
        const current = enabled[index]
        if (!current?.items) return
        setOpenSubmenu({ id: current.id, viaKeyboard: true })
        break
      }
      case 'ArrowLeft':
        if (!onBack) return
        onBack()
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <ul role="menu" aria-label={label} onKeyDown={handleKeyDown} className="flex flex-col gap-0.5">
      {items.map((item) => {
        const hasSubmenu = item.items !== undefined
        const isOpen = hasSubmenu && openSubmenu?.id === item.id
        return (
          <Fragment key={item.id}>
            {item.separatorBefore ? <li role="separator" className="my-1 h-px bg-line" /> : null}
            <li role="none" className="relative">
              <button
                ref={(node) => {
                  if (node) itemRefs.current.set(item.id, node)
                  else itemRefs.current.delete(item.id)
                }}
                type="button"
                role={item.checked !== undefined ? 'menuitemradio' : 'menuitem'}
                tabIndex={-1}
                disabled={item.disabled}
                aria-checked={item.checked}
                aria-haspopup={hasSubmenu ? 'menu' : undefined}
                aria-expanded={hasSubmenu ? isOpen : undefined}
                onClick={(event) => {
                  if (item.items) {
                    // A click opens the submenu and never closes it: the pointer already opened
                    // it when it arrived on the item, so toggling here would close it right away.
                    const viaKeyboard = event.detail === 0
                    setOpenSubmenu((previous) => ({
                      id: item.id,
                      viaKeyboard:
                        viaKeyboard ||
                        (previous !== null && previous.id === item.id && previous.viaKeyboard),
                    }))
                  } else {
                    onChoose(item)
                  }
                }}
                onPointerEnter={() =>
                  setOpenSubmenu((previous) => {
                    if (!item.items || item.disabled) return null
                    return previous?.id === item.id ? previous : { id: item.id, viaKeyboard: false }
                  })
                }
                onFocus={() =>
                  setOpenSubmenu((previous) =>
                    previous && previous.id !== item.id ? null : previous,
                  )
                }
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm outline-none transition-colors hover:bg-accent-soft focus:bg-accent-soft disabled:opacity-50 disabled:hover:bg-transparent ${
                  item.danger ? 'text-accent' : 'text-ink'
                } ${isOpen ? 'bg-accent-soft' : ''}`}
              >
                {hasChecks ? (
                  <span aria-hidden="true" className="w-4 shrink-0 text-center">
                    {item.checked ? '✓' : ''}
                  </span>
                ) : null}
                <span className="flex-1 truncate">{item.label}</span>
                {hasSubmenu ? (
                  <span aria-hidden="true" className="inline-block text-ink-muted rtl:rotate-180">
                    ›
                  </span>
                ) : null}
              </button>
              {isOpen && item.items ? (
                <Submenu>
                  <MenuList
                    items={item.items}
                    label={item.label}
                    autoFocus={openSubmenu?.viaKeyboard ?? false}
                    onChoose={onChoose}
                    onBack={() => {
                      setOpenSubmenu(null)
                      itemRefs.current.get(item.id)?.focus({ preventScroll: true })
                    }}
                  />
                </Submenu>
              ) : null}
            </li>
          </Fragment>
        )
      })}
    </ul>
  )
}

function OpenMenu({
  x,
  y,
  items,
  label,
  onClose,
  keepFocus = false,
}: Omit<ContextMenuProps, 'open'>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  // Remember who had the focus, to give it back when the menu closes.
  const [previousFocus] = useState<Element | null>(() => document.activeElement)

  useEffect(() => {
    closeRef.current = onClose
  })
  useBackAction(true, onClose)

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const element = rootRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const left = Math.max(EDGE, Math.min(x, window.innerWidth - rect.width - EDGE))
    const top = Math.max(EDGE, Math.min(y, window.innerHeight - rect.height - EDGE))
    element.style.left = `${left}px`
    element.style.top = `${top}px`
  }, [x, y, items])

  useEffect(() => {
    function close() {
      closeRef.current()
    }
    function isInside(target: EventTarget | null) {
      return target instanceof Node && rootRef.current?.contains(target) === true
    }
    function handlePointerDown(event: PointerEvent) {
      if (!isInside(event.target)) close()
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' || event.key === 'Tab') close()
    }
    const width = window.innerWidth
    function handleResize() {
      if (!keepFocus || window.innerWidth !== width) close()
    }
    function handleScroll(event: Event) {
      if (!isInside(event.target)) close()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleResize)
    window.addEventListener('blur', close)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('blur', close)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [keepFocus])

  useEffect(() => {
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true })
    }
  }, [previousFocus])

  return (
    <div
      ref={rootRef}
      style={{ left: x, top: y }}
      onContextMenu={(event) => event.preventDefault()}
      // Pressing the menu must not move the focus out of the text.
      onMouseDown={keepFocus ? (event) => event.preventDefault() : undefined}
      className={`fixed z-50 min-w-48 max-w-72 ${panelStyles}`}
    >
      <MenuList
        items={items}
        label={label}
        autoFocus={!keepFocus}
        onChoose={(item) => {
          item.onSelect?.()
          onClose()
        }}
      />
    </div>
  )
}

export function ContextMenu({ open, ...menu }: ContextMenuProps) {
  if (!open) return null
  return createPortal(<OpenMenu {...menu} />, document.body)
}
