import { Button } from '../../components/ui/Button'
import type { SchedulesLabels } from './labels'
import { ScheduleIcon } from './ScheduleIcon'

// What the user sees in the section of the schedules while there is none: three short steps, and
// the button that starts the first one.
export function ScheduleGuide({
  labels,
  onCreate,
}: {
  labels: SchedulesLabels['guide']
  onCreate: () => void
}) {
  const steps = [labels.stepOne, labels.stepTwo, labels.stepThree]
  return (
    <section
      aria-labelledby="schedule-guide-title"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 py-8 text-center"
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <ScheduleIcon className="size-9" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 id="schedule-guide-title" className="text-2xl font-semibold">
          {labels.title}
        </h1>
        <p className="text-ink-muted">{labels.intro}</p>
      </div>
      <ol className="flex w-full flex-col gap-3 text-start">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex items-start gap-4 rounded-xl border border-line bg-surface-raised p-4"
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-on-accent"
            >
              {index + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{step.title}</span>
              <span className="text-sm text-ink-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Button onClick={onCreate}>{labels.create}</Button>
    </section>
  )
}
