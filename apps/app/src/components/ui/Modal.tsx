import { useEffect, useId, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { useBackAction } from '../back/useBackAction'

export type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  footer?: ReactNode
  // A large window for content that needs room (it is the whole screen on a phone).
  wide?: boolean
  // A normal window that scrolls when its content is taller than the screen (a long form).
  scroll?: boolean
}

export function Modal({ open, onClose, title, children, footer, wide, scroll }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useBackAction(open, onClose)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    // A click on the dialog itself (not on its content) is a click on the backdrop.
    if (event.target === event.currentTarget) onClose()
  }

  function handleNativeClose() {
    // The browser closes the dialog on its own (for example with Escape).
    // If the parent already closed it, there is nothing to report.
    if (open) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClick={handleClick}
      onClose={handleNativeClose}
      className={`m-auto w-[calc(100%_-_2rem)] rounded-2xl ${
        wide
          ? 'max-h-[calc(100%_-_2rem)] max-w-4xl overflow-y-auto'
          : scroll
            ? 'max-h-[calc(100%_-_2rem)] max-w-md overflow-y-auto'
            : 'max-w-md'
      } border border-line bg-surface-raised p-0 text-ink shadow-xl backdrop:bg-black/50`}
    >
      {open ? (
        <div className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <div>{children}</div>
          {footer ? <div className="flex flex-wrap justify-end gap-2">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  )
}
