import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import {
  clampTableSize,
  DEFAULT_TABLE_COLUMNS,
  DEFAULT_TABLE_ROWS,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
} from './tableActions'
import type { TableLabels } from './TableMenu'

export type TableInsertDialogProps = {
  labels: TableLabels
  onCreate: (rows: number, columns: number) => void
  onClose: () => void
}

// Asks how many rows and columns the new table has.
export function TableInsertDialog({ labels, onCreate, onClose }: TableInsertDialogProps) {
  const [rows, setRows] = useState(String(DEFAULT_TABLE_ROWS))
  const [columns, setColumns] = useState(String(DEFAULT_TABLE_COLUMNS))

  function handleCreate() {
    onCreate(
      clampTableSize(Number(rows), MAX_TABLE_ROWS),
      clampTableSize(Number(columns), MAX_TABLE_COLUMNS),
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={labels.insertTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {labels.cancel}
          </Button>
          <Button onClick={handleCreate}>{labels.create}</Button>
        </>
      }
    >
      <div
        className="flex flex-col gap-3"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            handleCreate()
          }
        }}
      >
        <TextField
          label={labels.rows}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_TABLE_ROWS}
          value={rows}
          onChange={(event) => setRows(event.target.value)}
          autoFocus
        />
        <TextField
          label={labels.columns}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_TABLE_COLUMNS}
          value={columns}
          onChange={(event) => setColumns(event.target.value)}
          hint={labels.sizeHint}
        />
      </div>
    </Modal>
  )
}
