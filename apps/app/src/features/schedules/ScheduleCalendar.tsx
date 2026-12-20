import { readableTextColor } from '../colors/colors'
import {
  HOUR_HEIGHT,
  blockBox,
  blockLines,
  formatMinutes,
  groupByDay,
  hourRange,
  weekdayName,
} from './calendarLayout'
import type { SchedulesLabels } from './labels'
import type { ScheduleSubject, Weekday } from './types'

export type ScheduleCalendarProps = {
  subjects: readonly ScheduleSubject[]
  language: string
  // The day that is highlighted.
  today: Weekday
  // The name of the schedule, for screen readers.
  name: string
  // A block was pressed: the screen shows that subject.
  onOpenSubject: (subject: ScheduleSubject) => void
  labels: SchedulesLabels
}

// The week of a schedule: a column for each day, a row for each hour, and each subject as a block
// of its color where it goes. The hours it has no time for wait in a row above the day.
export function ScheduleCalendar({
  subjects,
  language,
  today,
  name,
  onOpenSubject,
  labels,
}: ScheduleCalendarProps) {
  const range = hourRange(subjects)
  const days = groupByDay(subjects)
  const hours = Array.from({ length: range.last - range.first }, (_, index) => range.first + index)
  const bodyHeight = hours.length * HOUR_HEIGHT
  const anyUntimed = days.some((column) => column.untimed.length > 0)

  const timeColumn = 'sticky start-0 z-10 w-14 shrink-0 border-e border-line bg-surface-raised'

  return (
    <div
      role="group"
      aria-label={labels.calendar.label(name)}
      className="overflow-x-auto rounded-2xl border border-line bg-surface-raised"
    >
      <div className="min-w-[44rem]">
        <div className="flex border-b border-line">
          <div className={timeColumn} />
          {days.map(({ day }) => {
            const isToday = day === today
            return (
              <div
                key={day}
                aria-current={isToday ? 'date' : undefined}
                className="flex min-w-0 flex-1 items-center justify-center py-2"
              >
                <span
                  className={`rounded-full px-3 py-0.5 text-sm font-semibold uppercase ${
                    isToday ? 'bg-accent text-on-accent' : 'text-ink-muted'
                  }`}
                >
                  {weekdayName(day, language, 'short')}
                </span>
              </div>
            )
          })}
        </div>

        {anyUntimed ? (
          <div className="flex border-b border-line">
            <div className={`${timeColumn} px-1 py-1 text-center text-[0.65rem] text-ink-muted`}>
              {labels.calendar.noTime}
            </div>
            {days.map(({ day, untimed }) => (
              <div
                key={day}
                role="group"
                aria-label={`${weekdayName(day, language, 'long')}, ${labels.calendar.noTime}`}
                className="flex min-w-0 flex-1 flex-col gap-1 border-s border-line p-1"
              >
                {untimed.map((subject) => (
                  <SubjectBlock
                    key={subject.id}
                    subject={subject}
                    labels={labels}
                    onOpen={onOpenSubject}
                    compact
                  />
                ))}
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex">
          <div className={`${timeColumn} relative`} style={{ height: bodyHeight }}>
            {hours.map((hour, index) => (
              <span
                key={hour}
                className="absolute end-1.5 -translate-y-1/2 text-[0.7rem] text-ink-muted"
                style={{ top: index * HOUR_HEIGHT, display: index === 0 ? 'none' : undefined }}
              >
                {formatMinutes(hour * 60, language)}
              </span>
            ))}
          </div>
          {days.map(({ day, timed }) => (
            <div
              key={day}
              role="group"
              aria-label={weekdayName(day, language, 'long')}
              className="relative min-w-0 flex-1 border-s border-line"
              style={{
                height: bodyHeight,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_HEIGHT - 1}px, var(--line) ${HOUR_HEIGHT - 1}px, var(--line) ${HOUR_HEIGHT}px)`,
              }}
            >
              {timed.map((subject) => {
                const box = blockBox(subject.startMinutes ?? 0, subject.endMinutes ?? 0, range)
                return (
                  <div
                    key={subject.id}
                    className="absolute inset-x-1"
                    style={{ top: box.top + 1, height: box.height - 2 }}
                  >
                    <SubjectBlock
                      subject={subject}
                      labels={labels}
                      language={language}
                      height={box.height - 2}
                      onOpen={onOpenSubject}
                    />
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function SubjectBlock({
  subject,
  labels,
  language,
  height,
  onOpen,
  compact = false,
}: {
  subject: ScheduleSubject
  labels: SchedulesLabels
  language?: string
  // The height of the block in pixels, which decides how much of it can be written.
  height?: number
  onOpen: (subject: ScheduleSubject) => void
  compact?: boolean
}) {
  const modality =
    subject.modality === 'virtual'
      ? labels.modalities.virtual
      : subject.modality === 'in-person'
        ? labels.modalities.inPerson
        : ''
  const where = [subject.room, modality].filter((part) => part !== '').join(' · ')
  const time =
    language !== undefined && subject.startMinutes !== null && subject.endMinutes !== null
      ? `${formatMinutes(subject.startMinutes, language)} – ${formatMinutes(subject.endMinutes, language)}`
      : ''
  // A block with no height (the row of the subjects with no hours) writes everything.
  const lines =
    height === undefined
      ? { name: 2, time: time !== '', place: where !== '' }
      : blockLines(height, time !== '', where !== '')
  return (
    <button
      type="button"
      onClick={() => onOpen(subject)}
      aria-label={[subject.name, time, where].filter((part) => part !== '').join(', ')}
      style={{ backgroundColor: subject.color, color: readableTextColor(subject.color) }}
      className={`flex h-full w-full flex-col overflow-hidden rounded-lg px-2 ${
        compact ? 'py-1' : 'py-1.5'
      } cursor-pointer text-start shadow-sm transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
    >
      <span
        dir="auto"
        className="text-xs leading-tight font-semibold [overflow-wrap:anywhere]"
        style={{
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: lines.name,
          overflow: 'hidden',
        }}
      >
        {subject.name}
      </span>
      {lines.time ? (
        <span className="truncate text-[0.7rem] leading-tight opacity-90">{time}</span>
      ) : null}
      {lines.place ? (
        <span dir="auto" className="truncate text-[0.7rem] leading-tight opacity-90">
          {where}
        </span>
      ) : null}
    </button>
  )
}
