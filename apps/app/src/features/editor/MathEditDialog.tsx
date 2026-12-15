import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'

export type MathEditDialogLabels = {
  // Title when a formula is edited, and when a new one is written.
  title: string
  insertTitle: string
  field: string
  hint: string
  save: string
  delete: string
  cancel: string
}

export type MathEditDialogProps = {
  latex: string
  labels: MathEditDialogLabels
  onSave: (latex: string) => void
  // Without it (a new formula) there is nothing to delete, so the button is not shown.
  onDelete?: () => void
  onClose: () => void
}

// Render it only while it is needed, so the field always starts with the right formula.
export function MathEditDialog({ latex, labels, onSave, onDelete, onClose }: MathEditDialogProps) {
  const [value, setValue] = useState(latex)
  const canSave = value.trim() !== ''

  function handleSave() {
    if (canSave) onSave(value.trim())
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={onDelete ? labels.title : labels.insertTitle}
      footer={
        <>
          {onDelete ? (
            <Button variant="ghost" onClick={onDelete}>
              {labels.delete}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button onClick={handleSave} disabled={!canSave}>
            {labels.save}
          </Button>
        </>
      }
    >
      <div
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            handleSave()
          }
        }}
      >
        <TextField
          label={labels.field}
          hint={labels.hint}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      </div>
    </Modal>
  )
}
