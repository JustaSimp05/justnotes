import { useLanguage } from '../settings/useSettings'
import { weekdayOf } from './calendarLayout'
import type { SchedulesLabels } from './labels'
import { ScheduleCalendar } from './ScheduleCalendar'
import type { Schedule } from './types'
import { useScheduleSubjects } from './useScheduleSubjects'

// A schedule that is open: its name, and its week.
export function ScheduleView({
  schedule,
  labels,
}: {
  schedule: Schedule
  labels: SchedulesLabels
}) {
  const subjects = useScheduleSubjects(schedule.id)
  const language = useLanguage()
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <h1 dir="auto" className="truncate text-2xl font-semibold">
        {schedule.name}
      </h1>
      {subjects?.length === 0 ? <p className="text-ink-muted">{labels.noSubjects}</p> : null}
      <ScheduleCalendar
        subjects={subjects ?? []}
        language={language}
        today={weekdayOf(new Date())}
        name={schedule.name}
        labels={labels}
      />
    </div>
  )
}
