import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import { MAX_SCHEDULE_NAME } from './schedule'
import type { ScheduleResult } from './operations'

export type ScheduleNameDialogProps = {
  title: string
  fieldLabel: string
  confirmLabel: string
  cancelLabel: string
  emptyNameMessage: string
  notFoundMessage: string
  initialName?: string
  onSubmit: (name: string) => Promise<ScheduleResult>
  onClose: () => void
}

// Asks for the name of a schedule, to create it or to change it. Render it only while it is needed
// (or give it a new key each time), so the field always starts with the right text.
export function ScheduleNameDialog({
  title,
  fieldLabel,
  confirmLabel,
  cancelLabel,
  emptyNameMessage,
  notFoundMessage,
  initialName = '',
  onSubmit,
  onClose,
}: ScheduleNameDialogProps) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit() {
    if (saving) return
    setSaving(true)
    const result = await onSubmit(name)
    setSaving(false)
    if (result.ok) onClose()
    else setError(result.reason === 'empty-name' ? emptyNameMessage : notFoundMessage)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button onClick={() => void handleSubmit()}>{confirmLabel}</Button>
        </>
      }
    >
      <div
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
          maxLength={MAX_SCHEDULE_NAME}
          autoFocus
          dir="auto"
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
          error={error ?? undefined}
        />
      </div>
    </Modal>
  )
}
