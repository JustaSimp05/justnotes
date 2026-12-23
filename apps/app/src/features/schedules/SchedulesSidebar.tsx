import { useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ContextMenu } from '../../components/ui/ContextMenu'
import type { MenuItem } from '../../components/ui/ContextMenu'
import { useSetting } from '../settings/useSettings'
import type { SchedulesLabels } from './labels'
import { ScheduleIcon } from './ScheduleIcon'
import type { Schedule } from './types'

export type SchedulesSidebarProps = {
  schedules: Schedule[]
  // The schedule that is shown, if there is one.
  selectedId: string | null
  labels: SchedulesLabels
  onSelect: (schedule: Schedule) => void
  onCreate: () => void
  onRename: (schedule: Schedule) => void
  onDelete: (schedule: Schedule) => void
}

type MenuState = { schedule: Schedule; x: number; y: number }

// The list of the schedules, in the place where the list of notes is. Each one has a menu (with
// the right button, the menu key or its "more options" button) to mark it as the current one,
// rename it and delete it.
export function SchedulesSidebar({
  schedules,
  selectedId,
  labels,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: SchedulesSidebarProps) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [currentId, setCurrentId] = useSetting('currentScheduleId')

  function items(schedule: Schedule): MenuItem[] {
    const current = schedule.id === currentId
    return [
      {
        id: 'current',
        label: current ? labels.unmarkCurrent : labels.markCurrent,
        onSelect: () => setCurrentId(current ? '' : schedule.id),
      },
      { id: 'rename', label: labels.rename, onSelect: () => onRename(schedule) },
      {
        id: 'delete',
        label: labels.delete,
        danger: true,
        separatorBefore: true,
        onSelect: () => onDelete(schedule),
      },
    ]
  }

  function openAt(schedule: Schedule, event: MouseEvent<HTMLElement>) {
    event.preventDefault()
    setMenu({ schedule, x: event.clientX, y: event.clientY })
  }

  function openFromButton(schedule: Schedule, event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu({ schedule, x: rect.right, y: rect.bottom })
  }

  function handleKeyDown(schedule: Schedule, event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu({ schedule, x: rect.right, y: rect.top })
  }

  const menuSchedule = schedules.find((schedule) => schedule.id === menu?.schedule.id)

  return (
    <>
      <p className="truncate px-1 pt-1 text-lg font-semibold">{labels.section}</p>
      <Button onClick={onCreate}>{labels.newSchedule}</Button>
      {schedules.length === 0 ? (
        <p className="px-1 text-sm text-ink-muted">{labels.emptyList}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {schedules.map((schedule) => {
            const selected = schedule.id === selectedId
            return (
              <li
                key={schedule.id}
                onContextMenu={(event) => openAt(schedule, event)}
                className={`flex items-center rounded-lg border ${
                  selected
                    ? 'border-accent bg-accent-soft'
                    : 'border-transparent hover:bg-accent-soft'
                }`}
              >
                <button
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => onSelect(schedule)}
                  onKeyDown={(event) => handleKeyDown(schedule, event)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-start outline-none focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <ScheduleIcon className="size-4 shrink-0 text-accent" />
                  <span dir="auto" className="truncate text-sm font-medium">
                    {schedule.name}
                  </span>
                  {schedule.id === currentId ? (
                    <span className="ms-auto shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">
                      {labels.current}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  aria-label={labels.moreOptions}
                  aria-haspopup="menu"
                  onClick={(event) => openFromButton(schedule, event)}
                  className="me-1 flex size-7 shrink-0 items-center justify-center rounded-md text-ink-muted outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span aria-hidden="true">⋯</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <ContextMenu
        open={menu !== null && menuSchedule !== undefined}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuSchedule ? items(menuSchedule) : []}
        label={labels.options}
        onClose={() => setMenu(null)}
      />
    </>
  )
}
