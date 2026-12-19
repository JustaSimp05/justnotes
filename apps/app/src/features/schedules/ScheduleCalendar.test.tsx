import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { HOUR_HEIGHT } from './calendarLayout'
import { ScheduleCalendar } from './ScheduleCalendar'
import type { ScheduleSubject, Weekday } from './types'

function subject(overrides: Partial<ScheduleSubject> = {}): ScheduleSubject {
  return {
    id: 'a',
    scheduleId: 's',
    name: 'Psychology',
    days: [1],
    kind: null,
    modality: null,
    startMinutes: 480,
    endMinutes: 600,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...overrides,
  }
}

function show(subjects: ScheduleSubject[], today: Weekday = 3) {
  return render(
    <ScheduleCalendar
      subjects={subjects}
      language="en"
      today={today}
      name="Semester 1"
      onOpenSubject={vi.fn()}
      labels={en.schedules}
    />,
  )
}

const day = (name: string) => screen.getByRole('group', { name })

describe('ScheduleCalendar', () => {
  it('is named after its schedule and has the seven days from Monday to Sunday', () => {
    show([])
    expect(screen.getByRole('group', { name: 'Weekly calendar of Semester 1' })).toBeInTheDocument()
    for (const name of [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]) {
      expect(day(name)).toBeInTheDocument()
    }
    expect(screen.getByText('Mon')).toBeInTheDocument()
    expect(screen.getByText('Sun')).toBeInTheDocument()
  })

  it('marks the day of today', () => {
    const { container } = show([], 3)
    const marked = container.querySelectorAll('[aria-current="date"]')
    expect(marked).toHaveLength(1)
    expect(marked[0]).toHaveTextContent('Wed')
  })

  it('writes the hours of the day, from 8 to 9 at night, without a label at the very top', () => {
    show([])
    expect(screen.getByText('8:00 AM')).toBeInTheDocument()
    expect(screen.getByText('12:00 PM')).toBeInTheDocument()
    expect(screen.getByText('8:00 PM')).toBeInTheDocument()
    expect(screen.queryByText('9:00 PM')).toBeNull()
  })

  it('puts a block in its day, by its hours, with its color and its data', () => {
    show([
      subject({
        startMinutes: 510,
        endMinutes: 630,
        room: 'A-201',
        modality: 'virtual',
        color: '#2563eb',
      }),
    ])
    const block = within(day('Monday')).getByLabelText(/Psychology/)
    expect(block).toHaveTextContent('Psychology')
    expect(block).toHaveTextContent('8:30 AM – 10:30 AM')
    expect(block).toHaveTextContent('A-201 · Virtual')
    expect(block.style.backgroundColor).toBe('rgb(37, 99, 235)')
    // 8:30 is an hour and a half after 7:00, and the class lasts two hours.
    const place = block.parentElement as HTMLElement
    expect(place.style.top).toBe(`${1.5 * HOUR_HEIGHT + 1}px`)
    expect(place.style.height).toBe(`${2 * HOUR_HEIGHT - 2}px`)
    expect(within(day('Tuesday')).queryByLabelText(/Psychology/)).toBeNull()
  })

  it('shows a subject in every one of its days', () => {
    show([subject({ days: [2, 4, 6] })])
    for (const name of ['Tuesday', 'Thursday', 'Saturday']) {
      expect(within(day(name)).getByLabelText(/Psychology/)).toBeInTheDocument()
    }
    expect(within(day('Monday')).queryByLabelText(/Psychology/)).toBeNull()
  })

  it('shows two subjects of one day, each one in its place', () => {
    show([
      subject({ id: 'a', name: 'Morning', startMinutes: 480, endMinutes: 600 }),
      subject({ id: 'b', name: 'Afternoon', startMinutes: 840, endMinutes: 960 }),
    ])
    const morning = within(day('Monday')).getByLabelText(/Morning/).parentElement as HTMLElement
    const afternoon = within(day('Monday')).getByLabelText(/Afternoon/).parentElement as HTMLElement
    expect(parseFloat(afternoon.style.top)).toBeGreaterThan(parseFloat(morning.style.top))
  })

  it('writes only what the subject has: no room and no modality leave no empty line', () => {
    show([subject({ room: '', modality: null })])
    expect(within(day('Monday')).getByLabelText(/Psychology/)).not.toHaveTextContent('·')
  })

  it('makes the calendar longer when a subject starts earlier or ends later', () => {
    const { container } = show([subject({ startMinutes: 360, endMinutes: 420 })])
    expect(screen.getByText('6:00 AM')).toBeInTheDocument()
    const column = day('Monday')
    expect(column.style.height).toBe(`${(21 - 6) * HOUR_HEIGHT}px`)
    expect(container).toBeInTheDocument()
  })

  it('has a row for the subjects with no hours only when there are some', () => {
    const { unmount } = show([subject()])
    expect(screen.queryByText('No time')).toBeNull()
    unmount()

    show([
      subject({ id: 'n', name: 'Seminar', days: [2, 5], startMinutes: null, endMinutes: null }),
    ])
    expect(screen.getByText('No time')).toBeInTheDocument()
    for (const name of ['Tuesday', 'Friday']) {
      const row = screen.getByRole('group', { name: `${name}, No time` })
      expect(within(row).getByLabelText('Seminar')).toBeInTheDocument()
    }
  })

  it('writes the days and hours as the language does', () => {
    render(
      <ScheduleCalendar
        subjects={[subject()]}
        language="es"
        today={1}
        name="Semestre 1"
        onOpenSubject={vi.fn()}
        labels={en.schedules}
      />,
    )
    expect(screen.getByText('lun')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'domingo' })).toBeInTheDocument()
  })

  it('reads dark text on a light color and light text on a dark one', () => {
    show([
      subject({ id: 'l', name: 'Light', days: [1], color: '#fde68a' }),
      subject({ id: 'd', name: 'Dark', days: [2], color: '#1e3a8a' }),
    ])
    const light = within(day('Monday')).getByLabelText(/Light/)
    const dark = within(day('Tuesday')).getByLabelText(/Dark/)
    expect(light.style.color).not.toBe(dark.style.color)
  })
})

describe('ScheduleCalendar blocks', () => {
  it('tell which subject was pressed', async () => {
    const opened: string[] = []
    const { default: userEvent } = await import('@testing-library/user-event')
    render(
      <ScheduleCalendar
        subjects={[
          subject({ id: 'timed', name: 'Timed' }),
          subject({ id: 'loose', name: 'Loose', days: [2], startMinutes: null, endMinutes: null }),
        ]}
        language="en"
        today={1}
        name="Semester 1"
        onOpenSubject={(item) => opened.push(item.id)}
        labels={en.schedules}
      />,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Timed/ }))
    await user.click(screen.getByRole('button', { name: 'Loose' }))
    expect(opened).toEqual(['timed', 'loose'])
  })
})
