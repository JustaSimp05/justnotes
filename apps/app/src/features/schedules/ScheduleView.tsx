import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useLanguage } from '../settings/useSettings'
import { weekdayOf } from './calendarLayout'
import type { SchedulesLabels } from './labels'
import { ScheduleCalendar } from './ScheduleCalendar'
import { nextSubjectColor } from './subject'
import { SubjectDeleteDialog, SubjectDetail } from './SubjectDetail'
import { SubjectForm } from './SubjectForm'
import type { Schedule } from './types'
import { useScheduleSubjects } from './useScheduleSubjects'

// What is open over the calendar: the choice of what to do with a subject, the form to add a subject, the data of one, the form to change
// it, or the question before deleting it.
type SubjectDialog =
  { kind: 'add' } | { kind: 'choose' | 'view' | 'edit' | 'delete'; subjectId: string }

// A schedule that is open: its name, the button to add a subject, and its week.
export function ScheduleView({
  schedule,
  labels,
  onViewNotes,
}: {
  schedule: Schedule
  labels: SchedulesLabels
  // Shows the notes of a subject. Without it, a subject opens straight to its details.
  onViewNotes?: (subjectId: string) => void
}) {
  const subjects = useScheduleSubjects(schedule.id)
  const language = useLanguage()
  const [dialog, setDialog] = useState<SubjectDialog | null>(null)
  const close = () => setDialog(null)

  const subject =
    dialog !== null && dialog.kind !== 'add'
      ? subjects?.find((candidate) => candidate.id === dialog.subjectId)
      : undefined

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 dir="auto" className="min-w-0 truncate text-2xl font-semibold">
          {schedule.name}
        </h1>
        <Button onClick={() => setDialog({ kind: 'add' })}>{labels.subject.add}</Button>
      </div>
      {subjects?.length === 0 ? <p className="text-ink-muted">{labels.noSubjects}</p> : null}
      <ScheduleCalendar
        subjects={subjects ?? []}
        language={language}
        today={weekdayOf(new Date())}
        name={schedule.name}
        onOpenSubject={(opened) =>
          setDialog({ kind: onViewNotes ? 'choose' : 'view', subjectId: opened.id })
        }
        labels={labels}
      />

      {/* The form waits for the subjects, because the color it suggests depends on them. */}
      {dialog?.kind === 'add' && subjects ? (
        <SubjectForm
          scheduleId={schedule.id}
          suggestedColor={nextSubjectColor(subjects.map((item) => item.color))}
          language={language}
          labels={labels}
          onClose={close}
        />
      ) : null}
      {subject && dialog?.kind === 'choose' ? (
        <Modal
          open
          onClose={close}
          title={subject.name}
          footer={
            <Button variant="ghost" onClick={close}>
              {labels.subject.close}
            </Button>
          }
        >
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => {
                close()
                onViewNotes?.(subject.id)
              }}
            >
              {labels.subject.viewNotes}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setDialog({ kind: 'view', subjectId: subject.id })}
            >
              {labels.subject.viewDetails}
            </Button>
          </div>
        </Modal>
      ) : null}
      {subject && dialog?.kind === 'view' ? (
        <SubjectDetail
          subject={subject}
          language={language}
          labels={labels}
          onEdit={() => setDialog({ kind: 'edit', subjectId: subject.id })}
          onDelete={() => setDialog({ kind: 'delete', subjectId: subject.id })}
          onClose={close}
        />
      ) : null}
      {subject && dialog?.kind === 'edit' ? (
        <SubjectForm
          key={subject.id}
          scheduleId={schedule.id}
          subject={subject}
          suggestedColor={subject.color}
          language={language}
          labels={labels}
          onClose={close}
        />
      ) : null}
      {subject && dialog?.kind === 'delete' ? (
        <SubjectDeleteDialog subject={subject} labels={labels} onClose={close} />
      ) : null}
    </div>
  )
}
