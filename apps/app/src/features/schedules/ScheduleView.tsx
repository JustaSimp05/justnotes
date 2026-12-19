import type { SchedulesLabels } from './labels'
import { ScheduleIcon } from './ScheduleIcon'
import type { Schedule } from './types'

// A schedule that is open. For now it shows its name, and that it has no subjects yet.
export function ScheduleView({
  schedule,
  labels,
}: {
  schedule: Schedule
  labels: Pick<SchedulesLabels, 'noSubjects'>
}) {
  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-4">
      <h1 dir="auto" className="truncate text-2xl font-semibold">
        {schedule.name}
      </h1>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line p-8 text-center text-ink-muted">
        <ScheduleIcon className="size-10 text-accent" />
        <p className="max-w-sm">{labels.noSubjects}</p>
      </div>
    </div>
  )
}
