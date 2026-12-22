import { useEffect, useId, useImperativeHandle, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import { useBackAction } from './back/useBackAction'
import { Button } from './ui/Button'

export type SidebarControls = {
  closeSidebar: () => void
  // Opens the sidebar on small screens (on wide ones it is always open).
  openSidebar: () => void
}

export type AppLayoutProps = {
  sidebar: ReactNode | ((controls: SidebarControls) => ReactNode)
  menuLabel: string
  // A bar above everything, for a notice that must not cover the notes.
  banner?: ReactNode
  // Next to the name of the app, in the top bar of a phone.
  headerAction?: ReactNode
  // The bar of tabs, above what is shown.
  tabs?: ReactNode
  children?: ReactNode
  // Lets what is outside the sidebar open and close it.
  controlsRef?: Ref<SidebarControls>
}

export function AppLayout({
  sidebar,
  menuLabel,
  banner,
  headerAction,
  tabs,
  children,
  controlsRef,
}: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const sidebarId = useId()

  const closeSidebar = () => setSidebarOpen(false)
  const openSidebar = () => setSidebarOpen(true)

  // With nothing open over it, "back" on a phone goes from the note to the list.
  useBackAction(
    true,
    () => {
      const phone = window.matchMedia?.('(max-width: 767px)').matches ?? false
      if (!phone || sidebarOpen) return false
      openSidebar()
    },
    { base: true },
  )

  useImperativeHandle(
    controlsRef,
    () => ({
      closeSidebar: () => setSidebarOpen(false),
      openSidebar: () => setSidebarOpen(true),
    }),
    [],
  )

  useEffect(() => {
    if (!sidebarOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen])

  return (
    <div className="flex h-dvh bg-surface pt-[var(--sat)] pr-[var(--sar)] pb-[var(--sab)] pl-[var(--sal)] text-ink">
      {sidebarOpen ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={closeSidebar}
        />
      ) : null}

      <aside
        id={sidebarId}
        className={`fixed inset-y-0 start-0 z-30 w-72 max-w-[calc(100%-3.5rem)] shrink-0 overflow-y-auto pt-[var(--sat)] pb-[var(--sab)] ltr:pl-[var(--sal)] rtl:pr-[var(--sar)] md:p-0 border-e border-line bg-surface-raised transition-transform md:static md:max-w-none md:visible md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'invisible translate-x-[calc(var(--flip)*-100%)]'
        }`}
      >
        {typeof sidebar === 'function' ? sidebar({ closeSidebar, openSidebar }) : sidebar}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {banner}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 md:hidden">
          <Button
            variant="ghost"
            aria-label={menuLabel}
            aria-expanded={sidebarOpen}
            aria-controls={sidebarId}
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </Button>
          <span className="font-semibold">JustNotes</span>
          {headerAction}
        </header>

        {tabs}

        <main className="flex-1 overflow-y-auto p-3 md:p-6">{children}</main>
      </div>
    </div>
  )
}
