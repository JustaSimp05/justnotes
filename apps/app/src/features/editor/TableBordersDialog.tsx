import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ColorPicker } from '../colors/ColorPicker'
import { BORDER_STYLES, BORDER_WIDTHS } from './tableBorders'
import type { TableBorders } from './tableBorders'
import type { TableLabels } from './TableMenu'

export type TableBordersDialogProps = {
  labels: TableLabels
  // How the lines are now.
  borders: TableBorders
  // The colors chosen lately, the last one first.
  recent: readonly string[]
  onApply: (borders: TableBorders) => void
  // A color was chosen: the app can remember it.
  onColorChosen: (hex: string) => void
  onClose: () => void
}

// The color shown in the picker while the table uses the color of the theme.
const PICKER_START = '#808080'

const CHOICE =
  'rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent'

type ChoiceProps = { selected: boolean; onSelect: () => void; children: string }

function Choice({ selected, onSelect, children }: ChoiceProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`${CHOICE} ${
        selected
          ? 'border-accent bg-accent-soft text-accent'
          : 'border-line text-ink hover:bg-accent-soft'
      }`}
    >
      {children}
    </button>
  )
}

// The window where the user chooses how the lines of a table look: which ones are drawn, how
// thick and what color.
export function TableBordersDialog({
  labels,
  borders,
  recent,
  onApply,
  onColorChosen,
  onClose,
}: TableBordersDialogProps) {
  const [style, setStyle] = useState(borders.style)
  const [width, setWidth] = useState(borders.width)
  const [color, setColor] = useState(borders.color)

  return (
    <Modal
      open
      onClose={onClose}
      title={labels.bordersTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button onClick={() => onApply({ style, width, color })}>{labels.apply}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="radiogroup" aria-label={labels.borderStyle} className="flex flex-col gap-2">
          <p className="text-sm font-medium text-ink">{labels.borderStyle}</p>
          <div className="flex flex-wrap gap-2">
            {BORDER_STYLES.map((option) => (
              <Choice key={option} selected={style === option} onSelect={() => setStyle(option)}>
                {labels.styles[option]}
              </Choice>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label={labels.borderWidth} className="flex flex-col gap-2">
          <p className="text-sm font-medium text-ink">{labels.borderWidth}</p>
          <div className="flex flex-wrap gap-2">
            {BORDER_WIDTHS.map((option) => (
              <Choice key={option} selected={width === option} onSelect={() => setWidth(option)}>
                {String(option)}
              </Choice>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-ink">{labels.borderColor}</p>
          <div role="radiogroup" aria-label={labels.borderColor}>
            <Choice selected={color === null} onSelect={() => setColor(null)}>
              {labels.defaultColor}
            </Choice>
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
      </div>
    </Modal>
  )
}
