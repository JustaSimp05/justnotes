import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import type { FolderActionResult } from './folderActions'

export type FolderNameDialogProps = {
  open: boolean
  title: string
  fieldLabel: string
  confirmLabel: string
  cancelLabel: string
  emptyNameMessage: string
  notFoundMessage: string
  initialName?: string
  onSubmit: (name: string) => Promise<FolderActionResult>
  onClose: () => void
}

// Render it only while it is needed (or give it a new key each time),
// so the field always starts with the right text.
export function FolderNameDialog({
  open,
  title,
  fieldLabel,
  confirmLabel,
  cancelLabel,
  emptyNameMessage,
  notFoundMessage,
  initialName = '',
  onSubmit,
  onClose,
}: FolderNameDialogProps) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit() {
    if (saving) return
    setSaving(true)
    const result = await onSubmit(name)
    setSaving(false)
    if (result.ok) {
      onClose()
    } else {
      setError(result.reason === 'empty-name' ? emptyNameMessage : notFoundMessage)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button onClick={handleSubmit}>{confirmLabel}</Button>
        </>
      }
    >
      <div
        className="flex flex-col gap-2"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void handleSubmit()
          }
        }}
      >
        <TextField
          label={fieldLabel}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
        />
        {error ? (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
