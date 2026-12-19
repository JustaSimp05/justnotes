import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { readableTextColor } from '../colors/colors'
import type { SchedulesLabels } from './labels'
import { deleteSubject } from './operations'
import { listDays, timeRange } from './subjectText'
import type { ScheduleSubject } from './types'

// Every data of a subject, with the buttons to change it or delete it.
export function SubjectDetail({
  subject,
  language,
  labels,
  onEdit,
  onDelete,
  onClose,
}: {
  subject: ScheduleSubject
  language: string
  labels: SchedulesLabels
  onEdit: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const text = labels.subject
  const rows: [string, string][] = [[text.detail.days, listDays(subject.days, language)]]
  if (subject.startMinutes !== null && subject.endMinutes !== null) {
    rows.push([text.detail.time, timeRange(subject.startMinutes, subject.endMinutes, language)])
  }
  if (subject.kind)
    rows.push([text.detail.kind, text.kinds[subject.kind === 'lab' ? 'lab' : 'class']])
  if (subject.modality) {
    rows.push([
      text.detail.modality,
      subject.modality === 'virtual' ? labels.modalities.virtual : labels.modalities.inPerson,
    ])
  }
  if (subject.room) rows.push([text.detail.room, subject.room])
  if (subject.teacher) rows.push([text.detail.teacher, subject.teacher])

  return (
    <Modal
      open
      onClose={onClose}
      title={subject.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {text.close}
          </Button>
          <Button variant="secondary" onClick={onDelete}>
            {text.delete}
          </Button>
          <Button onClick={onEdit}>{text.edit}</Button>
        </>
      }
    >
      <div
        aria-hidden="true"
        className="mb-4 h-2 rounded-full"
        style={{ backgroundColor: subject.color, color: readableTextColor(subject.color) }}
      />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([title, value]) => (
          <div key={title} className="contents">
            <dt className="text-ink-muted">{title}</dt>
            <dd dir="auto" className="min-w-0 font-medium [overflow-wrap:anywhere]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}

// Asks before a subject is deleted.
export function SubjectDeleteDialog({
  subject,
  labels,
  onClose,
}: {
  subject: ScheduleSubject
  labels: SchedulesLabels
  onClose: () => void
}) {
  const text = labels.subject
  return (
    <Modal
      open
      onClose={onClose}
      title={text.deleteTitle}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button
            onClick={async () => {
              await deleteSubject(subject.id)
              onClose()
            }}
          >
            {text.deleteConfirm}
          </Button>
        </>
      }
    >
      <p className="text-ink-muted">
        <span dir="auto" className="font-medium text-ink">
          {subject.name}
        </span>
        {' — '}
        {text.deleteMessage}
      </p>
    </Modal>
  )
}
