import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { NoteSubject } from '../noteSubjects/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import type { RestorePoint, RestorePointData } from './types'

// What the device has now, deleted things included.
export type LocalSnapshot = RestorePointData

export type RestoreSummary = {
  // Notes that were gone, or in the trash, and are back.
  notesBack: number
  // Notes that were edited since: the old version is added as another note, nothing is replaced.
  notesCopied: number
  folders: number
  tags: number
  schedules: number
  subjects: number
}

export type RestorePlan = {
  // Notes that are in the trash and have to come out of it (with their pictures).
  reviveNotes: string[]
  // Notes to add as new ones.
  addNotes: Note[]
  // Folders, tags, schedules and subjects to write: the ones that were deleted, or are gone.
  putFolders: Folder[]
  putTags: Tag[]
  putSchedules: Schedule[]
  putSubjects: ScheduleSubject[]
  // The subjects of the notes that are added as new ones.
  putNoteSubjects: NoteSubject[]
  summary: RestoreSummary
}

export type PlanOptions = {
  now: number
  newId: () => string
  // The title of the old version of a note that was edited since, so it can be told apart.
  copyTitle: (title: string, madeAt: number) => string
}

function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

// Works out what restoring a point would do. It never replaces or deletes anything: what was
// deleted since comes back, and a note that was edited since keeps its new text, with the old
// version added next to it. A note that was deleted for good comes back as a new note (its id is
// remembered by the server as gone), without its pictures, which are not in the point.
export function planRestore(
  local: LocalSnapshot,
  point: RestorePoint,
  { now, newId, copyTitle }: PlanOptions,
): RestorePlan {
  const { data } = point
  const localFolders = byId(local.folders)
  const localTags = byId(local.tags)
  const localSchedules = byId(local.schedules)
  const localNotes = byId(local.notes)
  const localSubjects = byId(local.scheduleSubjects)

  // A thing that was deleted comes back as it is now, only not deleted. One that is gone is
  // written as it was.
  function revive<T extends { id: string; updatedAt: number; deletedAt: number | null }>(
    wanted: readonly T[],
    here: ReadonlyMap<string, T>,
  ): T[] {
    const written: T[] = []
    for (const item of wanted) {
      if (item.deletedAt !== null) continue
      const current = here.get(item.id)
      if (current === undefined) written.push({ ...item, updatedAt: now })
      else if (current.deletedAt !== null) {
        written.push({ ...current, updatedAt: now, deletedAt: null })
      }
    }
    return written
  }

  const putTags = revive(data.tags, localTags)
  const putFolders = revive(data.folders, localFolders).map((folder) => ({ ...folder }))
  const putSchedules = revive(data.schedules, localSchedules)

  const liveTagIds = new Set(
    [...local.tags.filter((tag) => tag.deletedAt === null), ...putTags].map((tag) => tag.id),
  )
  const liveFolderIds = new Set(
    [...local.folders.filter((folder) => folder.deletedAt === null), ...putFolders].map(
      (folder) => folder.id,
    ),
  )
  const liveScheduleIds = new Set(
    [...local.schedules.filter((schedule) => schedule.deletedAt === null), ...putSchedules].map(
      (schedule) => schedule.id,
    ),
  )

  // A folder whose parent is not there goes to the top level.
  for (const folder of putFolders) {
    if (folder.parentId !== null && !liveFolderIds.has(folder.parentId)) folder.parentId = null
  }

  const putSubjects = revive(data.scheduleSubjects, localSubjects).filter((subject) =>
    liveScheduleIds.has(subject.scheduleId),
  )

  const reviveNotes: string[] = []
  const addNotes: Note[] = []
  const putNoteSubjects: NoteSubject[] = []
  const links = new Map((data.noteSubjects ?? []).map((link) => [link.noteId, link]))
  // A note added as a new one keeps the subject it had.
  const keepSubject = (oldId: string, noteId: string) => {
    const link = links.get(oldId)
    if (link && link.deletedAt === null) putNoteSubjects.push({ ...link, noteId, updatedAt: now })
  }
  let notesBack = 0
  let notesCopied = 0
  for (const wanted of data.notes) {
    if (wanted.deletedAt !== null) continue
    const current = localNotes.get(wanted.id)
    const folderId =
      wanted.folderId !== null && liveFolderIds.has(wanted.folderId) ? wanted.folderId : null
    const tagIds = wanted.tagIds.filter((tagId) => liveTagIds.has(tagId))
    if (current === undefined) {
      const id = newId()
      addNotes.push({ ...wanted, id, folderId, tagIds, updatedAt: now, deletedAt: null })
      keepSubject(wanted.id, id)
      notesBack += 1
    } else if (current.deletedAt !== null) {
      reviveNotes.push(current.id)
      notesBack += 1
    } else if (current.title !== wanted.title || current.content !== wanted.content) {
      const id = newId()
      keepSubject(wanted.id, id)
      addNotes.push({
        ...wanted,
        id,
        title: copyTitle(wanted.title, point.createdAt),
        folderId,
        tagIds,
        updatedAt: now,
        deletedAt: null,
      })
      notesCopied += 1
    }
  }

  return {
    reviveNotes,
    addNotes,
    putFolders,
    putTags,
    putSchedules,
    putSubjects,
    putNoteSubjects,
    summary: {
      notesBack,
      notesCopied,
      folders: putFolders.length,
      tags: putTags.length,
      schedules: putSchedules.length,
      subjects: putSubjects.length,
    },
  }
}
