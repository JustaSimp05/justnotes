import katex from 'katex'
import { useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import type { MathKind } from './mathActions'

export type MathEditDialogLabels = {
  // Title when a formula is edited, and when a new one is written.
  title: string
  insertTitle: string
  field: string
  hint: string
  // Title of the area that shows the formula while it is typed, and what it says
  // when there is nothing yet or the formula is not valid.
  preview: string
  previewEmpty: string
  previewError: string
  save: string
  delete: string
  cancel: string
}

export type MathEditDialogProps = {
  latex: string
  // A block formula is drawn big and centered, an inline one like a part of the text.
  kind: MathKind
  labels: MathEditDialogLabels
  onSave: (latex: string) => void
  // Without it (a new formula) there is nothing to delete, so the button is not shown.
  onDelete?: () => void
  onClose: () => void
}

type Preview = { status: 'empty' } | { status: 'error' } | { status: 'ok'; html: string }

// KaTeX escapes the text of the formula, so its output is safe to show as HTML.
function renderPreview(latex: string, kind: MathKind): Preview {
  if (latex.trim() === '') return { status: 'empty' }
  try {
    const html = katex.renderToString(latex, {
      displayMode: kind === 'block',
      throwOnError: true,
    })
    return { status: 'ok', html }
  } catch {
    return { status: 'error' }
  }
}

// Render it only while it is needed, so the field always starts with the right formula.
export function MathEditDialog({
  latex,
  kind,
  labels,
  onSave,
  onDelete,
  onClose,
}: MathEditDialogProps) {
  const [value, setValue] = useState(latex)
  const canSave = value.trim() !== ''
  const preview = useMemo(() => renderPreview(value, kind), [value, kind])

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
          // LaTeX is written from left to right in every language.
          dir="ltr"
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
        <div className="mt-3">
          <p className="mb-1 text-sm font-medium text-ink">{labels.preview}</p>
          <div
            role="group"
            aria-label={labels.preview}
            className="flex min-h-16 items-center justify-center overflow-x-auto rounded-lg border border-line bg-surface p-3 text-ink"
          >
            {preview.status === 'ok' ? (
              <span dangerouslySetInnerHTML={{ __html: preview.html }} />
            ) : (
              <span
                className={
                  preview.status === 'error' ? 'text-sm text-accent' : 'text-sm text-ink-muted'
                }
              >
                {preview.status === 'error' ? labels.previewError : labels.previewEmpty}
              </span>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
