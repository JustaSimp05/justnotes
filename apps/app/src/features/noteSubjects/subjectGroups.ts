import type { Schedule, ScheduleSubject } from '../schedules/types'

// A subject as the user thinks of it. In a schedule it can be written more than once (the class
// and the lab, for example): the ones with the same name are one, and share their notes.
export type SubjectChoice = {
  // The subject a note is linked to when this one is chosen.
  id: string
  // Every entry of the schedule that is this subject.
  ids: string[]
  name: string
  color: string
}

export type SubjectGroup = { scheduleId: string; scheduleName: string; subjects: SubjectChoice[] }

// The subjects of each schedule, by name. A schedule without subjects is left out.
export function groupSubjects(
  schedules: readonly Schedule[],
  subjects: readonly ScheduleSubject[],
): SubjectGroup[] {
  const groups = schedules.map((schedule) => {
    const byName = new Map<string, SubjectChoice>()
    for (const subject of subjects) {
      if (subject.scheduleId !== schedule.id || subject.deletedAt !== null) continue
      const key = subject.name.trim().toLocaleLowerCase()
      const known = byName.get(key)
      if (known) known.ids.push(subject.id)
      else {
        const { id, name, color } = subject
        byName.set(key, { id, ids: [id], name, color })
      }
    }
    const sorted = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
    return { scheduleId: schedule.id, scheduleName: schedule.name, subjects: sorted }
  })
  return groups.filter((group) => group.subjects.length > 0)
}

// The choice that an entry of a schedule belongs to, if it is still there.
export function findChoice(
  groups: readonly SubjectGroup[],
  subjectId: string | null,
): SubjectChoice | undefined {
  if (subjectId === null) return undefined
  return groups.flatMap((group) => group.subjects).find((choice) => choice.ids.includes(subjectId))
}
