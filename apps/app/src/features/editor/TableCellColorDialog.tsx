import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ColorPicker } from '../colors/ColorPicker'
import type { TableLabels } from './TableMenu'

export type TableCellColorDialogProps = {
  labels: TableLabels
  // The color behind the text now, or null for none.
  color: string | null
  // The colors chosen lately, the last one first.
  recent: readonly string[]
  // null takes the color away.
  onApply: (color: string | null) => void
  // A color was chosen: the app can remember it.
  onColorChosen: (hex: string) => void
  onClose: () => void
}

const PICKER_START = '#3b82f6'

// The window where the user chooses the color behind the text of the selected cells.
export function TableCellColorDialog({
  labels,
  color: initial,
  recent,
  onApply,
  onColorChosen,
  onClose,
}: TableCellColorDialogProps) {
  const [color, setColor] = useState(initial)

  return (
    <Modal
      open
      onClose={onClose}
      title={labels.cells.colorTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button onClick={() => onApply(color)}>{labels.apply}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div role="radiogroup" aria-label={labels.cells.colorTitle}>
          <button
            type="button"
            role="radio"
            aria-checked={color === null}
            onClick={() => setColor(null)}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
              color === null
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink hover:bg-accent-soft'
            }`}
          >
            {labels.cells.noColor}
          </button>
        </div>
        <div className="flex justify-center">
          <ColorPicker
            value={color ?? PICKER_START}
            labels={labels.picker}
            recent={recent}
            onChange={setColor}
            onCommit={onColorChosen}
          />
        </div>
      </div>
    </Modal>
  )
}
