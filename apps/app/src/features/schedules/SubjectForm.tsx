import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/TextField'
import { weekdayName } from './calendarLayout'
import type { SchedulesLabels } from './labels'
import { addSubject, updateSubject } from './operations'
import type { SubjectResult } from './operations'
import { MAX_ROOM, MAX_SUBJECT_NAME, MAX_TEACHER, SUBJECT_COLORS } from './subject'
import { groupClashes, listDays, minutesToTime, timeRange, timeToMinutes } from './subjectText'
import type { Modality, ScheduleSubject, SessionKind, Weekday } from './types'
import { WEEKDAYS } from './types'

export type SubjectFormProps = {
  scheduleId: string
  // The subject that is changed. None: a new one is added.
  subject?: ScheduleSubject
  // The color a new subject starts with.
  suggestedColor: string
  language: string
  labels: SchedulesLabels
  onClose: () => void
}

const choiceOn = 'border-accent bg-accent text-on-accent'
const choiceOff = 'border-line bg-surface-raised text-ink hover:bg-accent-soft'
const choiceBase =
  'inline-flex h-10 items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

// The window to add a subject or to change one. Only the name and the days are needed. If the
// subject clashes with another one the window stays open and says with which. Render it only while
// it is needed, so the fields always start with the right data.
export function SubjectForm({
  scheduleId,
  subject,
  suggestedColor,
  language,
  labels,
  onClose,
}: SubjectFormProps) {
  const text = labels.subject
  const [name, setName] = useState(subject?.name ?? '')
  const [days, setDays] = useState<Weekday[]>(subject?.days ?? [])
  const [kind, setKind] = useState<SessionKind | null>(subject?.kind ?? null)
  const [modality, setModality] = useState<Modality | null>(subject?.modality ?? null)
  const [start, setStart] = useState(minutesToTime(subject?.startMinutes ?? null))
  const [end, setEnd] = useState(minutesToTime(subject?.endMinutes ?? null))
  const [room, setRoom] = useState(subject?.room ?? '')
  const [teacher, setTeacher] = useState(subject?.teacher ?? '')
  const [color, setColor] = useState(subject?.color ?? suggestedColor)
  const [failure, setFailure] = useState<Extract<SubjectResult, { ok: false }> | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit() {
    if (saving) return
    setSaving(true)
    const input = {
      name,
      days,
      kind,
      modality,
      startMinutes: timeToMinutes(start),
      endMinutes: timeToMinutes(end),
      room,
      teacher,
      color,
    }
    const result = subject
      ? await updateSubject(subject.id, input)
      : await addSubject(scheduleId, input)
    setSaving(false)
    if (result.ok) onClose()
    else setFailure(result)
  }

  function toggleDay(day: Weekday) {
    setDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    )
    setFailure(null)
  }

  return (
    <Modal
      open
      scroll
      onClose={onClose}
      title={subject ? text.editTitle : text.addTitle}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button onClick={() => void handleSubmit()}>{text.save}</Button>
        </>
      }
    >
      <div
        className="flex flex-col gap-4"
        onKeyDown={(event) => {
          // Enter in a field saves; on a button it does what the button does.
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
            event.preventDefault()
            void handleSubmit()
          }
        }}
      >
        <TextField
          label={text.name}
          value={name}
          maxLength={MAX_SUBJECT_NAME}
          autoFocus
          dir="auto"
          onChange={(event) => {
            setName(event.target.value)
            setFailure(null)
          }}
        />

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-ink">{text.days}</legend>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={days.includes(day)}
                aria-label={weekdayName(day, language, 'long')}
                onClick={() => toggleDay(day)}
                className={`${choiceBase} px-0 uppercase ${days.includes(day) ? choiceOn : choiceOff}`}
              >
                {weekdayName(day, language, 'short')}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={text.start}
            type="time"
            value={start}
            onChange={(event) => {
              setStart(event.target.value)
              setFailure(null)
            }}
          />
          <TextField
            label={text.end}
            type="time"
            value={end}
            onChange={(event) => {
              setEnd(event.target.value)
              setFailure(null)
            }}
          />
          <p className="col-span-2 -mt-1 text-sm text-ink-muted">{text.timeHint}</p>
        </div>

        <ChoiceGroup
          label={text.kind}
          value={kind}
          options={[
            { value: 'class', label: text.kinds.class },
            { value: 'lab', label: text.kinds.lab },
          ]}
          onChange={setKind}
        />
        <ChoiceGroup
          label={text.modality}
          value={modality}
          options={[
            { value: 'in-person', label: labels.modalities.inPerson },
            { value: 'virtual', label: labels.modalities.virtual },
          ]}
          onChange={setModality}
        />

        <TextField
          label={text.room}
          value={room}
          maxLength={MAX_ROOM}
          dir="auto"
          onChange={(event) => setRoom(event.target.value)}
        />
        <TextField
          label={text.teacher}
          value={teacher}
          maxLength={MAX_TEACHER}
          dir="auto"
          onChange={(event) => setTeacher(event.target.value)}
        />

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-ink">{text.color}</legend>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={color.toLowerCase() === option}
                aria-label={text.colorOption(index + 1)}
                onClick={() => setColor(option)}
                style={{ backgroundColor: option }}
                className={`h-8 w-8 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  color.toLowerCase() === option ? 'outline-2 outline-offset-2 outline-ink' : ''
                }`}
              />
            ))}
          </div>
        </fieldset>

        {failure ? <FailureMessage failure={failure} labels={labels} language={language} /> : null}
      </div>
    </Modal>
  )
}

function ChoiceGroup<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: Value | null
  options: { value: Value; label: string }[]
  onChange: (value: Value | null) => void
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            // Pressing the one that is chosen takes the choice back: it is optional.
            onClick={() => onChange(value === option.value ? null : option.value)}
            className={`${choiceBase} ${value === option.value ? choiceOn : choiceOff}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function FailureMessage({
  failure,
  labels,
  language,
}: {
  failure: Extract<SubjectResult, { ok: false }>
  labels: SchedulesLabels
  language: string
}) {
  const errors = labels.subject.errors
  if (failure.reason === 'clash') {
    return (
      <div role="alert" className="flex flex-col gap-1 text-sm text-accent">
        <p className="font-medium">{errors.clash}</p>
        <ul className="list-disc ps-5">
          {groupClashes(failure.clashes).map((group) => (
            <li key={group.name + group.startMinutes} dir="auto">
              {errors.clashLine(
                group.name,
                listDays(group.days, language),
                timeRange(group.startMinutes, group.endMinutes, language),
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  const message = {
    'empty-name': errors.emptyName,
    'no-days': errors.noDays,
    'incomplete-time': errors.incompleteTime,
    'bad-time': errors.badTime,
    'not-found': errors.notFound,
  }[failure.reason]
  return (
    <p role="alert" className="text-sm text-accent">
      {message}
    </p>
  )
}
