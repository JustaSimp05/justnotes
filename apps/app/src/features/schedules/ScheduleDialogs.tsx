import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { SchedulesLabels } from './labels'
import { addSchedule, deleteSchedule, updateScheduleName } from './operations'
import { ScheduleNameDialog } from './ScheduleNameDialog'
import type { Schedule } from './types'

export type ScheduleDialog =
  | { kind: 'create' }
  | { kind: 'rename'; schedule: Schedule }
  | { kind: 'delete'; schedule: Schedule }

export type ScheduleDialogsProps = {
  dialog: ScheduleDialog | null
  labels: SchedulesLabels['dialogs']
  cancelLabel: string
  onClose: () => void
  // A schedule was created: the screen opens it.
  onCreated: (schedule: Schedule) => void
  // A schedule was deleted: the screen closes its tab.
  onDeleted: (scheduleId: string) => void
}

// The windows to create, rename and delete a schedule. Only the one that is needed is drawn.
export function ScheduleDialogs({
  dialog,
  labels,
  cancelLabel,
  onClose,
  onCreated,
  onDeleted,
}: ScheduleDialogsProps) {
  if (dialog === null) return null

  if (dialog.kind === 'delete') {
    const { schedule } = dialog
    return (
      <Modal
        open
        onClose={onClose}
        title={labels.deleteTitle}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button
              onClick={async () => {
                await deleteSchedule(schedule.id)
                onDeleted(schedule.id)
                onClose()
              }}
            >
              {labels.deleteConfirm}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">
          <span dir="auto" className="font-medium text-ink">
            {schedule.name}
          </span>
          {' — '}
          {labels.deleteMessage}
        </p>
      </Modal>
    )
  }

  const renaming = dialog.kind === 'rename' ? dialog.schedule : null
  return (
    <ScheduleNameDialog
      key={renaming?.id ?? 'create'}
      title={renaming ? labels.renameTitle : labels.createTitle}
      fieldLabel={labels.nameField}
      confirmLabel={renaming ? labels.save : labels.create}
      cancelLabel={cancelLabel}
      emptyNameMessage={labels.emptyName}
      notFoundMessage={labels.notFound}
      initialName={renaming?.name}
      onSubmit={async (name) => {
        const result = renaming
          ? await updateScheduleName(renaming.id, name)
          : await addSchedule(name)
        if (result.ok && !renaming) onCreated(result.schedule)
        return result
      }}
      onClose={onClose}
    />
  )
}
