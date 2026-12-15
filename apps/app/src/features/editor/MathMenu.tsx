import { useMemo } from 'react'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { MATH_GROUPS, MATH_INSERTIONS } from './mathActions'
import type { MathGroup, MathKind } from './mathActions'

export type MathMenuLabels = {
  // Name of the toolbar button, also its tooltip.
  button: string
  // Accessible name of the menu.
  menu: string
  inline: string
  block: string
  groups: Record<MathGroup, string>
  // Name of each template and symbol, by its id in MATH_INSERTIONS.
  items: Record<string, string>
}

export type MathMenuProps = {
  open: boolean
  // Where the menu appears, in window coordinates.
  x: number
  y: number
  labels: MathMenuLabels
  // The user chose to write a formula (empty, or from a template).
  onWrite: (kind: MathKind, latex: string) => void
  // The user chose a symbol: insert it right away.
  onInsert: (kind: MathKind, latex: string) => void
  // True when a finger or the mouse opened the menu: the text keeps the focus (and the phone
  // keyboard stays open). False when the keyboard opened it.
  keepFocus: boolean
  onClose: () => void
}

// The one menu with everything math: formulas, templates and symbols.
export function MathMenu({
  open,
  x,
  y,
  labels,
  onWrite,
  onInsert,
  keepFocus,
  onClose,
}: MathMenuProps) {
  const items = useMemo<MenuItem[]>(
    () => [
      { id: 'inline', label: labels.inline, onSelect: () => onWrite('inline', '') },
      { id: 'block', label: labels.block, onSelect: () => onWrite('block', '') },
      ...MATH_GROUPS.map((group, index) => ({
        id: group,
        label: labels.groups[group],
        separatorBefore: index === 0,
        items: MATH_INSERTIONS.filter((item) => item.group === group).map((item) => {
          const name = labels.items[item.id] ?? item.id
          return {
            id: item.id,
            label: item.glyph ? `${item.glyph}   ${name}` : name,
            onSelect: () =>
              item.opensDialog ? onWrite('inline', item.latex) : onInsert('inline', item.latex),
          }
        }),
      })),
    ],
    [labels, onWrite, onInsert],
  )

  return (
    <ContextMenu
      open={open}
      x={x}
      y={y}
      items={items}
      label={labels.menu}
      keepFocus={keepFocus}
      onClose={onClose}
    />
  )
}
