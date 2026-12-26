import type { AttachmentLabels } from '../attachments/AttachmentList'
import { useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import { AppLayout } from '../../components/AppLayout'
import type { SidebarControls } from '../../components/AppLayout'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import type { EditorToolbarLabels } from '../editor/EditorToolbar'
import type { MathLabels } from '../editor/RichTextEditor'
import { createFolderNamed, renameFolderNamed } from '../folders/folderActions'
import type { FolderContents } from '../folders/folderActions'
import { changeFolderColor } from '../folders/folderColorActions'
import { FolderColorDialog } from '../folders/FolderColorDialog'
import { FolderDeleteDialog } from '../folders/FolderDeleteDialog'
import { FolderNameDialog } from '../folders/FolderNameDialog'
import { FolderPath } from '../folders/FolderPath'
import { FolderRail } from '../folders/FolderRail'
import { flattenFolderTree } from '../folders/folderOptions'
import { buildFolderTree, descendantIds } from '../folders/folderTree'
import { groupNotesIntoFolder } from '../folders/groupNotes'
import { deleteFolder, deleteFolderWithContents, moveFolderToParent } from '../folders/operations'
import type { FolderTreeContents } from '../folders/folderActions'
import type { Folder } from '../folders/types'
import { useFolders } from '../folders/useFolders'
import type { ColorPickerLabels } from '../colors/ColorPicker'
import type { TagLabels } from '../tags/NoteTags'
import {
  addTagNamedToNote,
  changeTagColor,
  deleteTag,
  mergeTags,
  removeTagFromNote,
  renameTagNamed,
} from '../tags/operations'
import { useTags } from '../tags/useTags'
import { TagFilter } from '../tags/TagFilter'
import { TagManagerDialog } from '../tags/TagManagerDialog'
import type { TagManagerLabels } from '../tags/TagManagerDialog'
import { countNotesPerTag } from '../tags/tag'
import type { TagFilterLabels } from '../tags/TagFilter'
import { existingTagIds, filterByTags, toggleTagId } from '../tags/filterByTags'
import { useNoteIdsWithImages } from '../images/useNoteIdsWithImages'
import { applyFilters, narrowsList, noFilters } from '../search/filters'
import type { SearchFilters } from '../search/filters'
import { SearchFilterPanel } from '../search/SearchFilterPanel'
import type { SearchFilterLabels } from '../search/SearchFilterPanel'
import { SearchBox } from '../search/SearchBox'
import type { SearchLabels } from '../search/SearchBox'
import { createSearchIndex, parseQuery } from '../search/search'
import { addRecentColor } from '../colors/recentColors'
import { movePinnedNote, pinNote, unpinNote } from '../pins/operations'
import { pinnedFirst } from '../pins/pin'
import { usePins } from '../pins/usePins'
import { useNow } from './useNow'
import type { ExportNoteLabels } from '../export/ExportNoteButton'
import { ScheduleDialogs } from '../schedules/ScheduleDialogs'
import type { ScheduleDialog } from '../schedules/ScheduleDialogs'
import { ScheduleGuide } from '../schedules/ScheduleGuide'
import { ScheduleIcon } from '../schedules/ScheduleIcon'
import { ScheduleView } from '../schedules/ScheduleView'
import { SchedulesSidebar } from '../schedules/SchedulesSidebar'
import type { SchedulesLabels } from '../schedules/labels'
import { useSchedules } from '../schedules/useSchedules'
import { TabBar } from '../tabs/TabBar'
import type { TabBarLabels } from '../tabs/TabBar'
import { closeTab, openTab, reconcileTabs, tabKey } from '../tabs/tabs'
import { loadTabs, saveTabs } from '../tabs/tabsStorage'
import type { TabsState } from '../tabs/tabs'
import type { ExportPdfLabels } from '../export/ExportPdfButton'
import type { Note } from './types'
import { useExportNote } from '../export/useExportNote'
import type { HistoryLabels } from '../history/HistoryDialog'
import { ImportButton } from '../import/ImportButton'
import { useReceiveShared } from '../share/useReceiveShared'
import { useShareNote } from '../share/useShareNote'
import type { ImportLabels } from '../import/ImportButton'
import { useExportPdf } from '../export/useExportPdf'
import { NoteWithMenu } from './NoteWithMenu'
import { SubjectFilter } from '../noteSubjects/SubjectFilter'
import type { SubjectFilterLabels } from '../noteSubjects/SubjectFilter'
import { findChoice } from '../noteSubjects/subjectGroups'
import { useNoteSubjects } from '../noteSubjects/useNoteSubjects'
import { useSubjectGroups } from '../noteSubjects/useSubjectGroups'
import { SubjectLinkDialog } from '../noteSubjects/SubjectLinkDialog'
import type { SubjectLinkLabels } from '../noteSubjects/SubjectLinkDialog'
import { NoteSidebarList } from './NoteSidebarList'
import { sortNotes } from './noteOrder'
import { useLanguage, useSetting } from '../settings/useSettings'
import { FolderPinDialog, FolderUnlockDialog } from '../lock/FolderLockDialogs'
import type { FolderLockLabels, FolderPinMode } from '../lock/FolderLockDialogs'
import { folderLockState, hiddenFolderIds } from '../lock/folderLocked'
import type { FolderLockState } from '../lock/folderLocked'
import type { LockScreenLabels } from '../lock/LockScreen'
import { useFolderLocks } from '../lock/useFolderLocks'
import { makeSafetyPoint } from '../restorePoints/triggers'
import { ProfileButton } from '../account/ProfileButton'
import type { ProfileLabels } from '../account/ProfileButton'
import { SettingsWindow } from '../settings/SettingsWindow'
import { UpdateBanner } from '../updates/UpdateBanner'
import { UpdateIconButton } from '../updates/UpdateIconButton'
import type { SettingsLabels } from '../settings/SettingsWindow'
import { TrashDialog } from '../trash/TrashDialog'
import type { TrashLabels } from '../trash/TrashDialog'
import {
  addNote,
  deleteNote,
  editNote,
  moveNoteToFolder,
  purgeNote,
  emptyTrash,
  restoreNote,
} from './operations'
import { ConflictDialog } from '../sync/ConflictDialog'
import type { ConflictDialogLabels, ConflictTarget } from '../sync/ConflictDialog'
import { useConflictIds } from '../sync/useConflicts'
import { useDeletedNotes, useNotes } from './useNotes'

type FolderRailLabels = ComponentProps<typeof FolderRail>['labels']
// The export texts of the list are the ones of the export buttons, so they are not repeated.
type NoteListLabels = Omit<
  ComponentProps<typeof NoteSidebarList>['labels'],
  'exportMarkdown' | 'exportPdf' | 'linkSubject' | 'share'
>

export type FolderDialogLabels = {
  nameField: string
  emptyName: string
  notFound: string
  createTitle: string
  create: string
  renameTitle: string
  save: string
  deleteTitle: string
  deleteConfirm: string
  deleteMessage: (folder: Folder, contents: FolderContents) => string
  createSubfolderTitle: string
  // The second question, when the folder has something inside.
  contentTitle: string
  contentMessage: (folder: Folder, inside: FolderTreeContents, locked: boolean) => string
  keepContent: string
  deleteContent: string
  colorTitle: string
  colorDone: string
}

export type NotesScreenLabels = {
  menu: string
  newNote: string
  importFiles: ImportLabels['importFiles']
  importFailed: ImportLabels['importFailed']
  emptyList: string
  emptyFolder: string
  noNoteSelected: string
  title: string
  content: string
  editorToolbar: EditorToolbarLabels
  editorMath: MathLabels
  deleteNote: string
  // The button next to the title of the open note, which opens its options.
  noteOptions: string
  subjectLink: SubjectLinkLabels & SubjectFilterLabels
  exportMarkdown: ExportNoteLabels
  share: string
  history: HistoryLabels
  attachments: AttachmentLabels
  shareFailed: (count: number) => string
  exportPdf: ExportPdfLabels
  tabs: TabBarLabels
  schedules: SchedulesLabels
  deleteTitle: string
  deleteMessage: string
  confirmDelete: string
  cancel: string
  conflicts: {
    banner: (count: number) => string
    editorNotice: string
    resolve: string
    dialog: ConflictDialogLabels
  }
  // Name suggested for the folder that is created when two notes are grouped
  // and the note it is dropped on has no title.
  newFolderName: string
  rail: FolderRailLabels
  // The bar with the path of the open folder, and the list of the folders inside it.
  folderPath: { path: string; subfolders: string }
  // The screen that asks for the PIN, in front of the app.
  lock: LockScreenLabels
  // The PIN of a folder: asking for it, and setting, changing and removing it.
  folderLock: FolderLockLabels
  colorPicker: ColorPickerLabels
  tags: TagLabels
  tagFilter: TagFilterLabels
  tagManager: TagManagerLabels
  search: SearchLabels
  searchFilters: SearchFilterLabels
  trash: TrashLabels
  profile: ProfileLabels
  settings: SettingsLabels
  noteList: Omit<NoteListLabels, 'empty'>
  folderDialogs: FolderDialogLabels
}

export type NotesScreenProps = {
  labels: NotesScreenLabels
}

type FolderDialog =
  // `parentId` is the folder the new one goes inside, or null for a top-level folder.
  | { kind: 'create'; parentId: string | null }
  | { kind: 'rename'; folder: Folder }
  | { kind: 'delete'; folder: Folder }
  | { kind: 'color'; folder: Folder }
  | { kind: 'pin'; folder: Folder; mode: FolderPinMode }
  // The PIN of a locked folder, asked before doing `then` with it.
  | { kind: 'unlock'; folder: Folder; then: 'open' | 'delete' }

export function NotesScreen({ labels }: NotesScreenProps) {
  const notes = useNotes()
  const deletedNotes = useDeletedNotes()
  const language = useLanguage()
  const [noteSort] = useSetting('noteSort')
  const [noteListView] = useSetting('noteListView')
  const [recentColors, setRecentColors] = useSetting('recentColors')
  const tags = useTags()
  const schedules = useSchedules()
  const pins = usePins()
  // The notes whose subject is being chosen.
  const [linkingNoteIds, setLinkingNoteIds] = useState<string[]>([])
  // The selected notes that are about to go to the trash. The number of the list makes it start
  // over, without a selection, once they are gone.
  const [deletingNoteIds, setDeletingNoteIds] = useState<string[]>([])
  const [listRound, setListRound] = useState(0)
  const folders = useFolders()
  const conflictIds = useConflictIds()
  const { snapshot: folderLockSnapshot, store: folderLocks } = useFolderLocks()
  const [restoreKeep] = useSetting('restorePointsKeep')
  // The exports started from the menu of a note in the list, which is not always the open one.
  const listMarkdown = useExportNote(null, labels.exportMarkdown)
  const share = useShareNote()
  const listPdf = useExportPdf(null, labels.exportPdf)
  // Deleting for good cannot be undone, so a copy of what is on the device is made first.
  const deleteForeverAfterCopy = async (remove: () => Promise<unknown>) => {
    await makeSafetyPoint('before-delete', folderLockSnapshot, restoreKeep)
    await remove()
  }
  // The notes that are open as tabs, and the one shown.
  // They come back as they were the last time the app was open.
  const [tabsState, setTabsState] = useState<TabsState>(() => loadTabs(window.localStorage))
  // The part of the app that is shown, which starts as the one of the tab that was open.
  const [section, setSection] = useState<'notes' | 'schedules'>(() =>
    tabsState.active?.kind === 'schedule' ? 'schedules' : 'notes',
  )
  const [scheduleDialog, setScheduleDialog] = useState<ScheduleDialog | null>(null)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [folderDialog, setFolderDialog] = useState<FolderDialog | null>(null)
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null)
  const deletingNote = notes?.find((note) => note.id === deletingNoteId)
  const [resolving, setResolving] = useState<ConflictTarget | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [trashOpen, setTrashOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [query, setQuery] = useState('')
  // The tags the list is filtered by.
  const [filterTagIds, setFilterTagIds] = useState<string[]>([])
  const [filterSubjectId, setFilterSubjectId] = useState<string | null>(null)
  const sidebar = useRef<SidebarControls>(null)
  const subjectGroups = useSubjectGroups()
  const noteSubjects = useNoteSubjects()
  const [filters, setFilters] = useState<SearchFilters>(noFilters)
  const imageNoteIds = useNoteIdsWithImages()
  const now = useNow()
  // What was read from the notes is kept between letters typed.
  const [searchIndex] = useState(createSearchIndex)
  // When the trash was opened, to count the days left of each note.
  const [trashOpenedAt, setTrashOpenedAt] = useState(0)

  // The sidebar only shows the top-level folders, like the servers of Discord.
  const allFolders = folders ?? []
  const railFolders = allFolders.filter((folder) => folder.parentId === null)

  // The folders whose notes are hidden until their PIN is given (and what is inside them).
  const hiddenFolders = hiddenFolderIds(folders ?? [], folderLockSnapshot)
  const lockStates: Record<string, FolderLockState> = {}
  for (const folder of allFolders) {
    const state = folderLockState(folderLockSnapshot, folder.id)
    if (state !== 'none') lockStates[folder.id] = state
  }
  // Every folder whose notes can be seen, at any depth.
  const openFolders = allFolders.filter((folder) => !hiddenFolders.has(folder.id))

  // If the chosen folder no longer exists, or it is locked again, fall back to "all notes".
  const activeFolderId = openFolders.some((folder) => folder.id === selectedFolderId)
    ? selectedFolderId
    : null
  const activeFolder = openFolders.find((folder) => folder.id === activeFolderId) ?? null
  // The open folder and the ones above it, from the top level down.
  const folderPath: Folder[] = []
  for (
    let step: Folder | undefined = activeFolder ?? undefined;
    step !== undefined && !folderPath.includes(step);
    step = allFolders.find((candidate) => candidate.id === step?.parentId)
  ) {
    folderPath.unshift(step)
  }
  // The rail only has the top-level folders, so it marks the one the open folder is inside.
  const railSelectedId = folderPath[0]?.id ?? null
  const subfolders = allFolders
    .filter((folder) => activeFolderId !== null && folder.parentId === activeFolderId)
    .sort((a, b) => a.name.localeCompare(b.name, language, { sensitivity: 'base' }))
  // The folders a note can be moved to, each with the path that tells apart equal names.
  const folderChoices = flattenFolderTree(buildFolderTree(openFolders)).map((option) => ({
    ...option.folder,
    name: option.path,
  }))

  // Inside a folder the pinned notes go first. The start (all notes) keeps its own order.
  const pinnedOnTop = (list: Note[]) =>
    activeFolderId === null ? list : pinnedFirst(list, pins ?? [])

  // Notes of a locked folder are not in any list, nor can they be opened.
  const shownNotes = notes?.filter(
    (note) => note.folderId === null || !hiddenFolders.has(note.folderId),
  )
  const searching = parseQuery(query).length > 0
  const activeTagIds = existingTagIds(filterTagIds, tags ?? [])
  const tagFiltering = activeTagIds.length > 0
  // Only the notes that have every chosen tag, in a folder or in a search.
  const pinnedIds = new Set((pins ?? []).map((pin) => pin.noteId))
  // The filters of the search: the date, the pictures, the pins, and the open folder.
  const hasOpenFolder = activeFolderId !== null
  const filtersNarrow = narrowsList(filters, hasOpenFolder)
  // The notes of one subject. A subject that was deleted filters nothing.
  const filterSubject = findChoice(subjectGroups ?? [], filterSubjectId)
  const subjectNoteIds = filterSubject
    ? new Set(
        (noteSubjects ?? [])
          .filter((link) => filterSubject.ids.includes(link.subjectId))
          .map((link) => link.noteId),
      )
    : null
  // Like a search, a subject is looked for in every folder.
  const listNarrows = filtersNarrow || subjectNoteIds !== null
  const filtering = searching || listNarrows
  const filterContext = {
    now,
    folderIds:
      activeFolderId === null
        ? null
        : new Set([activeFolderId, ...descendantIds(allFolders, activeFolderId)]),
    withImageIds: imageNoteIds ?? new Set<string>(),
    pinnedIds,
  }
  const filteredNotes = shownNotes
    ? applyFilters(filterByTags(shownNotes, activeTagIds), filters, filterContext).filter(
        (note) => subjectNoteIds === null || subjectNoteIds.has(note.id),
      )
    : undefined
  // A search looks in every note that can be seen, whatever folder is open. So does a list that
  // is filtered, unless the filter asks for the open folder.
  const visibleNotes = filteredNotes
    ? searching
      ? searchIndex
          .search(sortNotes(filteredNotes, noteSort, language), query, {
            titleOnly: filters.titleOnly,
          })
          .map((hit) => hit.note)
      : listNarrows
        ? sortNotes(filteredNotes, noteSort, language)
        : pinnedOnTop(
            sortNotes(
              filteredNotes.filter(
                (note) => activeFolderId === null || note.folderId === activeFolderId,
              ),
              noteSort,
              language,
            ),
          )
    : undefined
  // A tab whose note cannot be shown (in a locked folder, or deleted) is left out. The state keeps
  // it, so it comes back when the folder is unlocked; the view is what the screen shows.
  const shownIds = shownNotes ? new Set(shownNotes.map((note) => note.id)) : null
  const scheduleIds = schedules ? new Set(schedules.map((schedule) => schedule.id)) : null
  const tabsView = reconcileTabs(tabsState, (tab) => {
    const ids = tab.kind === 'note' ? shownIds : scheduleIds
    // What is still being read is not taken out.
    return ids ? ids.has(tab.id) : true
  })
  const selectedId = tabsView.active?.kind === 'note' ? tabsView.active.id : null
  const activeSchedule =
    tabsView.active?.kind === 'schedule'
      ? schedules?.find((schedule) => schedule.id === tabsView.active?.id)
      : undefined
  // What is shown is what is remembered, so a note that is gone does not stay in the memory.
  const rememberedTabs = useRef('')
  useEffect(() => {
    const text = JSON.stringify(tabsView)
    if (text === rememberedTabs.current) return
    rememberedTabs.current = text
    saveTabs(window.localStorage, tabsView)
  })
  const selectedNote = shownNotes?.find((note) => note.id === selectedId)
  const tabItems = tabsView.tabs.map((tab) =>
    tab.kind === 'note'
      ? { key: tabKey(tab), title: shownNotes?.find((note) => note.id === tab.id)?.title ?? '' }
      : {
          key: tabKey(tab),
          title: schedules?.find((schedule) => schedule.id === tab.id)?.name ?? '',
          icon: <ScheduleIcon className="size-4" />,
        },
  )
  const openNote = (id: string) => setTabsState(openTab(tabsView, { kind: 'note', id }))
  const closeNoteTab = (id: string) => setTabsState(closeTab(tabsView, { kind: 'note', id }))
  // A note made of what another app shared is shown at once.
  const [sharedLost, dismissSharedLost] = useReceiveShared((noteId) => {
    setSection('notes')
    setTabsState((state) => openTab(state, { kind: 'note', id: noteId }))
    sidebar.current?.closeSidebar()
  })
  // These two are called after something was waited for, so they start from the latest state.
  const openSchedule = (id: string) =>
    setTabsState((state) => openTab(state, { kind: 'schedule', id }))
  const closeScheduleTab = (id: string) =>
    setTabsState((state) => closeTab(state, { kind: 'schedule', id }))
  // The pin marks and the pin entry show only where the pins order the list: in a folder, and
  // not in a search.
  const pinsApply = activeFolderId !== null && !filtering
  // Only what the user can see is counted, so a locked folder does not give itself away.
  const noteConflicts = (shownNotes ?? []).filter((note) => conflictIds.notes.has(note.id))
  const folderConflicts = openFolders.filter((folder) => conflictIds.folders.has(folder.id))
  const conflictCount = noteConflicts.length + folderConflicts.length
  // What the "resolve" button of the warning opens: the next one that can be seen.
  const nextConflict: ConflictTarget | null = noteConflicts[0]
    ? { kind: 'note', id: noteConflicts[0].id }
    : folderConflicts[0]
      ? { kind: 'folder', id: folderConflicts[0].id }
      : null

  const creatingFolder = folderDialog?.kind === 'create'
  const renamingFolder = folderDialog?.kind === 'rename' ? folderDialog.folder : null
  const deletingFolder = folderDialog?.kind === 'delete' ? folderDialog.folder : null
  const coloringFolder = folderDialog?.kind === 'color' ? folderDialog.folder : null
  const pinDialog = folderDialog?.kind === 'pin' ? folderDialog : null
  const unlockDialog = folderDialog?.kind === 'unlock' ? folderDialog : null
  const closeFolderDialog = () => setFolderDialog(null)
  const folderLabel = (folder: Folder) => folder.name || labels.noteList.unnamedFolder

  // The places a folder can be moved to: every folder that can be seen, except itself and the
  // folders inside it (it would end up inside itself).
  const moveTargets = (folder: Folder) => {
    const banned = new Set([folder.id, ...descendantIds(allFolders, folder.id)])
    return folderChoices
      .filter((choice) => !banned.has(choice.id))
      .map((choice) => ({ id: choice.id, label: choice.name || labels.noteList.unnamedFolder }))
  }

  // A new folder inside another one. A locked folder asks for its PIN first, like when it is opened.
  function handleNewSubfolder(folder: Folder) {
    setFolderDialog({ kind: 'create', parentId: folder.id })
  }

  // A locked folder asks for its PIN before it is opened.
  function handleSelectFolder(folderId: string | null) {
    setSection('notes')
    const folder = allFolders.find((candidate) => candidate.id === folderId)
    if (folder && lockStates[folder.id] === 'locked') {
      setFolderDialog({ kind: 'unlock', folder, then: 'open' })
      return
    }
    setSelectedFolderId(folderId)
  }

  // Deleting a locked folder would move its notes out of it, so it asks for the PIN first.
  function handleDeleteFolder(folder: Folder) {
    if (lockStates[folder.id] === 'locked')
      setFolderDialog({ kind: 'unlock', folder, then: 'delete' })
    else setFolderDialog({ kind: 'delete', folder })
  }

  function handleDropNoteOnFolder(folderId: string | null, noteId: string) {
    if (folderId !== null && hiddenFolders.has(folderId)) return
    void moveNoteToFolder(noteId, folderId)
  }

  async function handleNewNote(closeSidebar: () => void) {
    const note = await addNote({ folderId: activeFolderId })
    openNote(note.id)
    closeSidebar()
  }

  async function handleConfirmDeleteSelected() {
    for (const noteId of deletingNoteIds) await deleteNote(noteId)
    setTabsState((state) =>
      deletingNoteIds.reduce((next, id) => closeTab(next, { kind: 'note', id }), state),
    )
    setDeletingNoteIds([])
    setListRound((round) => round + 1)
  }

  async function handleConfirmDeleteNote() {
    if (deletingNoteId !== null) await deleteNote(deletingNoteId)
    if (deletingNoteId !== null) closeNoteTab(deletingNoteId)
    setDeletingNoteId(null)
  }

  async function handleCreateFolder(name: string) {
    const result = await createFolderNamed(
      name,
      folderDialog?.kind === 'create' ? folderDialog.parentId : null,
    )
    if (result.ok) setSelectedFolderId(result.folder.id)
    return result
  }

  // `deleteContents` is true when the user also chose to delete what is inside: the notes go to
  // the trash and the folders inside are deleted. A copy of the device is kept first.
  async function handleConfirmDeleteFolder(folder: Folder, deleteContents: boolean) {
    let gone = [folder.id]
    if (deleteContents) {
      await makeSafetyPoint('before-delete', folderLockSnapshot, restoreKeep)
      const result = await deleteFolderWithContents(folder.id, hiddenFolders)
      if (!result.ok) {
        setFolderDialog(null)
        return
      }
      gone = result.folderIds
    } else {
      await deleteFolder(folder.id)
    }
    for (const id of gone) folderLocks.forget(id)
    // The folder that was open goes away: the user stays in the folder it was inside.
    if (selectedFolderId !== null && gone.includes(selectedFolderId)) {
      setSelectedFolderId(folder.parentId)
    }
    setFolderDialog(null)
  }

  async function handleDropNoteOnNote(sourceId: string, targetId: string) {
    const result = await groupNotesIntoFolder(sourceId, targetId, labels.newFolderName)
    if (result?.created) setSelectedFolderId(result.folder.id)
  }

  return (
    <AppLayout
      controlsRef={sidebar}
      menuLabel={labels.menu}
      banner={<UpdateBanner labels={labels.settings.versions} />}
      headerAction={<UpdateIconButton labels={labels.settings.versions} />}
      tabs={
        tabItems.length > 0 ? (
          <TabBar
            tabs={tabItems}
            activeKey={tabsView.active ? tabKey(tabsView.active) : null}
            labels={labels.tabs}
            onSelect={(key) => {
              const tab = tabsView.tabs.find((candidate) => tabKey(candidate) === key)
              if (!tab) return
              setTabsState(openTab(tabsView, tab))
              setSection(tab.kind === 'schedule' ? 'schedules' : 'notes')
            }}
            onClose={(key) => {
              const tab = tabsView.tabs.find((candidate) => tabKey(candidate) === key)
              if (tab) setTabsState(closeTab(tabsView, tab))
            }}
          />
        ) : undefined
      }
      sidebar={({ closeSidebar, openSidebar }) => (
        <div className="flex min-h-full">
          <div className="flex w-16 shrink-0 border-e border-line">
            <FolderRail
              folders={railFolders}
              selectedId={railSelectedId}
              onSelect={handleSelectFolder}
              onCreate={() => setFolderDialog({ kind: 'create', parentId: null })}
              onNewSubfolder={handleNewSubfolder}
              moveTargets={moveTargets}
              onMove={(folder, parentId) => void moveFolderToParent(folder.id, parentId)}
              onRename={(folder) => setFolderDialog({ kind: 'rename', folder })}
              onDelete={handleDeleteFolder}
              onChangeColor={(folder) => setFolderDialog({ kind: 'color', folder })}
              lockStates={lockStates}
              conflictIds={conflictIds.folders}
              onSetPin={(folder) => setFolderDialog({ kind: 'pin', folder, mode: 'set' })}
              onChangePin={(folder) => setFolderDialog({ kind: 'pin', folder, mode: 'change' })}
              onRemovePin={(folder) => setFolderDialog({ kind: 'pin', folder, mode: 'remove' })}
              onLockNow={(folder) => folderLocks.lockNow(folder.id)}
              onDropNote={handleDropNoteOnFolder}
              schedules={{
                label: labels.schedules.section,
                active: section === 'schedules',
                onOpen: () => setSection('schedules'),
              }}
              footer={
                <ProfileButton
                  labels={labels.profile}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenTags={() => setTagsOpen(true)}
                  onOpenTrash={() => {
                    setTrashOpenedAt(Date.now())
                    setTrashOpen(true)
                  }}
                />
              }
              labels={labels.rail}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
            {section === 'schedules' ? (
              <SchedulesSidebar
                schedules={schedules ?? []}
                selectedId={activeSchedule?.id ?? null}
                labels={labels.schedules}
                onSelect={(schedule) => {
                  openSchedule(schedule.id)
                  closeSidebar()
                }}
                onCreate={() => setScheduleDialog({ kind: 'create' })}
                onRename={(schedule) => setScheduleDialog({ kind: 'rename', schedule })}
                onDelete={(schedule) => setScheduleDialog({ kind: 'delete', schedule })}
              />
            ) : (
              <>
                <p className="truncate px-1 pt-1 text-lg font-semibold">
                  {filtering
                    ? labels.search.results
                    : activeFolder
                      ? activeFolder.name || labels.noteList.unnamedFolder
                      : labels.rail.allNotes}
                </p>
                {activeFolder && !filtering ? (
                  <FolderPath
                    path={folderPath}
                    subfolders={subfolders}
                    lockStates={lockStates}
                    conflictIds={conflictIds.folders}
                    onOpen={handleSelectFolder}
                    unnamed={labels.noteList.unnamedFolder}
                    onNewSubfolder={handleNewSubfolder}
                    moveTargets={moveTargets}
                    onMove={(folder, parentId) => void moveFolderToParent(folder.id, parentId)}
                    onRename={(folder) => setFolderDialog({ kind: 'rename', folder })}
                    onDelete={handleDeleteFolder}
                    onChangeColor={(folder) => setFolderDialog({ kind: 'color', folder })}
                    onSetPin={(folder) => setFolderDialog({ kind: 'pin', folder, mode: 'set' })}
                    onChangePin={(folder) =>
                      setFolderDialog({ kind: 'pin', folder, mode: 'change' })
                    }
                    onRemovePin={(folder) =>
                      setFolderDialog({ kind: 'pin', folder, mode: 'remove' })
                    }
                    onLockNow={(folder) => folderLocks.lockNow(folder.id)}
                    labels={{ ...labels.rail, ...labels.folderPath }}
                  />
                ) : null}
                <Button onClick={() => handleNewNote(closeSidebar)}>{labels.newNote}</Button>
                <ImportButton
                  folderId={activeFolderId}
                  labels={labels}
                  onImported={(noteId) => {
                    openNote(noteId)
                    closeSidebar()
                  }}
                />
                <SearchBox
                  value={query}
                  labels={labels.search}
                  onChange={setQuery}
                  onShortcut={openSidebar}
                />
                <SearchFilterPanel
                  filters={filters}
                  onChange={setFilters}
                  hasOpenFolder={hasOpenFolder}
                  labels={labels.searchFilters}
                />
                <TagFilter
                  tags={tags ?? []}
                  selected={activeTagIds}
                  labels={labels.tagFilter}
                  onToggle={(id) => setFilterTagIds(toggleTagId(activeTagIds, id))}
                  onClear={() => setFilterTagIds([])}
                />
                <SubjectFilter
                  groups={subjectGroups ?? []}
                  selected={filterSubjectId}
                  labels={labels.subjectLink}
                  onChange={setFilterSubjectId}
                />
                {conflictCount > 0 ? (
                  <p
                    role="status"
                    className="rounded-lg border border-conflict bg-conflict-soft px-3 py-2 text-xs"
                  >
                    {labels.conflicts.banner(conflictCount)}
                  </p>
                ) : null}
                {nextConflict ? (
                  <Button variant="secondary" onClick={() => setResolving(nextConflict)}>
                    {labels.conflicts.resolve}
                  </Button>
                ) : null}
                {listMarkdown.status}
                {listPdf.status}
                {visibleNotes ? (
                  <NoteSidebarList
                    key={listRound}
                    onDeleteNotes={setDeletingNoteIds}
                    onLinkSubjects={setLinkingNoteIds}
                    onExportMarkdown={(noteId) => listMarkdown.run(noteId)}
                    onShareNote={share}
                    onExportPdf={(noteId) => listPdf.run(noteId)}
                    onLinkSubject={(noteId) => setLinkingNoteIds([noteId])}
                    notes={visibleNotes}
                    folders={folderChoices}
                    showFolder={filtering}
                    highlight={searching ? parseQuery(query) : undefined}
                    snippets={!filters.titleOnly}
                    tags={tags ?? []}
                    pinnedIds={pinsApply ? pinnedIds : undefined}
                    onTogglePin={
                      pinsApply
                        ? (noteId, pinned) => void (pinned ? unpinNote(noteId) : pinNote(noteId))
                        : undefined
                    }
                    onReorderPinned={
                      pinsApply
                        ? (noteId, toIndex) =>
                            void movePinnedNote(
                              visibleNotes.filter((n) => pinnedIds.has(n.id)).map((n) => n.id),
                              noteId,
                              toIndex,
                            )
                        : undefined
                    }
                    selectedId={selectedId}
                    conflictIds={conflictIds.notes}
                    preview={
                      noteListView === 'preview'
                        ? {
                            dateField: noteSort === 'created' ? 'createdAt' : 'updatedAt',
                            language,
                          }
                        : undefined
                    }
                    labels={{
                      ...labels.noteList,
                      exportMarkdown: labels.exportMarkdown.button,
                      share: labels.share,
                      exportPdf: labels.exportPdf.button,
                      linkSubject: labels.subjectLink.menu,
                      empty:
                        filtering || tagFiltering
                          ? tagFiltering && !searching
                            ? labels.tagFilter.noResults
                            : subjectNoteIds && !searching
                              ? labels.subjectLink.noResults
                              : labels.search.noResults
                          : activeFolderId === null
                            ? labels.emptyList
                            : labels.emptyFolder,
                    }}
                    onSelect={(id) => {
                      openNote(id)
                      closeSidebar()
                    }}
                    onMoveToFolder={(noteId, folderId) => moveNoteToFolder(noteId, folderId)}
                    onDeleteNote={(noteId) => setDeletingNoteId(noteId)}
                    onDropNoteOnNote={handleDropNoteOnNote}
                  />
                ) : null}
              </>
            )}
          </div>
        </div>
      )}
    >
      {activeSchedule ? (
        <ScheduleView
          key={activeSchedule.id}
          schedule={activeSchedule}
          labels={labels.schedules}
          onViewNotes={(subjectId) => {
            // Every note of the subject: nothing else narrows the list.
            setQuery('')
            setFilters(noFilters)
            setFilterTagIds([])
            setFilterSubjectId(subjectId)
            setSection('notes')
            // On a phone the list is in the menu at the side.
            sidebar.current?.openSidebar()
          }}
        />
      ) : selectedNote ? (
        <NoteWithMenu
          key={selectedNote.id}
          note={selectedNote}
          labels={labels}
          onChange={(changes) => editNote(selectedNote.id, changes)}
          onDelete={() => setDeletingNoteId(selectedNote.id)}
          onLinkSubject={() => setLinkingNoteIds([selectedNote.id])}
          onShare={share && (() => share(selectedNote.id))}
          tags={tags ?? []}
          recentColors={recentColors}
          onAddTag={(name) => addTagNamedToNote(selectedNote.id, name)}
          onRemoveTag={(tagId) => void removeTagFromNote(selectedNote.id, tagId)}
          onChooseTagColor={(tagId, hex) => {
            void changeTagColor(tagId, hex)
            setRecentColors(addRecentColor(recentColors, hex))
          }}
          conflictNotice={
            conflictIds.notes.has(selectedNote.id) ? labels.conflicts.editorNotice : undefined
          }
          resolveLabel={labels.conflicts.resolve}
          onResolve={() => setResolving({ kind: 'note', id: selectedNote.id })}
        />
      ) : section === 'schedules' && schedules?.length === 0 ? (
        <ScheduleGuide
          labels={labels.schedules.guide}
          onCreate={() => setScheduleDialog({ kind: 'create' })}
        />
      ) : (
        <p className="text-ink-muted">
          {section === 'schedules' ? labels.schedules.pickOne : labels.noNoteSelected}
        </p>
      )}

      <ScheduleDialogs
        dialog={scheduleDialog}
        labels={labels.schedules.dialogs}
        cancelLabel={labels.cancel}
        onClose={() => setScheduleDialog(null)}
        onCreated={(schedule) => openSchedule(schedule.id)}
        onDeleted={closeScheduleTab}
      />

      <ConflictDialog
        target={resolving}
        onClose={() => setResolving(null)}
        labels={labels.conflicts.dialog}
        language={language}
      />

      <Modal
        open={deletingNoteId !== null}
        onClose={() => setDeletingNoteId(null)}
        title={labels.deleteTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingNoteId(null)}>
              {labels.cancel}
            </Button>
            <Button onClick={handleConfirmDeleteNote}>{labels.confirmDelete}</Button>
          </>
        }
      >
        <p className="text-ink-muted">
          <span dir="auto" className="font-medium text-ink">
            {deletingNote === undefined
              ? ''
              : deletingNote.title.trim() === ''
                ? labels.noteList.untitled
                : deletingNote.title}
          </span>
          {' — '}
          {labels.deleteMessage}
        </p>
      </Modal>

      {creatingFolder ? (
        <FolderNameDialog
          open
          title={
            folderDialog?.kind === 'create' && folderDialog.parentId !== null
              ? labels.folderDialogs.createSubfolderTitle
              : labels.folderDialogs.createTitle
          }
          fieldLabel={labels.folderDialogs.nameField}
          confirmLabel={labels.folderDialogs.create}
          cancelLabel={labels.cancel}
          emptyNameMessage={labels.folderDialogs.emptyName}
          notFoundMessage={labels.folderDialogs.notFound}
          onSubmit={handleCreateFolder}
          onClose={closeFolderDialog}
        />
      ) : null}

      {renamingFolder ? (
        <FolderNameDialog
          open
          title={labels.folderDialogs.renameTitle}
          fieldLabel={labels.folderDialogs.nameField}
          confirmLabel={labels.folderDialogs.save}
          cancelLabel={labels.cancel}
          emptyNameMessage={labels.folderDialogs.emptyName}
          notFoundMessage={labels.folderDialogs.notFound}
          initialName={renamingFolder.name}
          onSubmit={(name) => renameFolderNamed(renamingFolder.id, name)}
          onClose={closeFolderDialog}
        />
      ) : null}

      {coloringFolder ? (
        <FolderColorDialog
          key={coloringFolder.id}
          folder={coloringFolder}
          title={labels.folderDialogs.colorTitle}
          doneLabel={labels.folderDialogs.colorDone}
          pickerLabels={labels.colorPicker}
          recent={recentColors}
          onChoose={(hex) => {
            void changeFolderColor(coloringFolder.id, hex)
            setRecentColors(addRecentColor(recentColors, hex))
          }}
          onClose={closeFolderDialog}
        />
      ) : null}

      {deletingFolder ? (
        <FolderDeleteDialog
          open
          folder={deletingFolder}
          title={labels.folderDialogs.deleteTitle}
          message={labels.folderDialogs.deleteMessage}
          confirmLabel={labels.folderDialogs.deleteConfirm}
          cancelLabel={labels.cancel}
          contentTitle={labels.folderDialogs.contentTitle}
          contentMessage={labels.folderDialogs.contentMessage}
          keepContentLabel={labels.folderDialogs.keepContent}
          deleteContentLabel={labels.folderDialogs.deleteContent}
          hiddenFolderIds={hiddenFolders}
          onConfirm={(deleteContents) => handleConfirmDeleteFolder(deletingFolder, deleteContents)}
          onClose={closeFolderDialog}
        />
      ) : null}

      {pinDialog ? (
        <FolderPinDialog
          mode={pinDialog.mode}
          folderId={pinDialog.folder.id}
          folderName={folderLabel(pinDialog.folder)}
          labels={labels.folderLock}
          onClose={closeFolderDialog}
        />
      ) : null}

      {unlockDialog ? (
        <FolderUnlockDialog
          folderId={unlockDialog.folder.id}
          folderName={folderLabel(unlockDialog.folder)}
          labels={labels.folderLock}
          onUnlocked={() => {
            if (unlockDialog.then === 'open') {
              setSelectedFolderId(unlockDialog.folder.id)
              setSection('notes')
              closeFolderDialog()
            } else {
              setFolderDialog({ kind: 'delete', folder: unlockDialog.folder })
            }
          }}
          onClose={closeFolderDialog}
        />
      ) : null}

      <Modal
        open={sharedLost > 0}
        onClose={dismissSharedLost}
        title={labels.share}
        footer={<Button onClick={dismissSharedLost}>{labels.subjectLink.close}</Button>}
      >
        <p className="text-ink-muted">{labels.shareFailed(sharedLost)}</p>
      </Modal>

      <Modal
        open={deletingNoteIds.length > 0}
        onClose={() => setDeletingNoteIds([])}
        title={labels.deleteTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingNoteIds([])}>
              {labels.cancel}
            </Button>
            <Button onClick={() => void handleConfirmDeleteSelected()}>
              {labels.confirmDelete}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">
          {labels.noteList.deleteSelectedMessage(deletingNoteIds.length)}
        </p>
      </Modal>

      {linkingNoteIds.length > 0 ? (
        <SubjectLinkDialog
          noteIds={linkingNoteIds}
          labels={labels.subjectLink}
          onClose={() => setLinkingNoteIds([])}
        />
      ) : null}

      <TrashDialog
        open={trashOpen}
        onClose={() => setTrashOpen(false)}
        notes={deletedNotes}
        hiddenFolderIds={hiddenFolders}
        labels={labels.trash}
        language={language}
        now={trashOpenedAt}
        onRestore={(noteId) => void restoreNote(noteId)}
        onDeleteForever={(noteId) => void deleteForeverAfterCopy(() => purgeNote(noteId))}
        onEmpty={() => void deleteForeverAfterCopy(() => emptyTrash())}
      />

      <TagManagerDialog
        open={tagsOpen}
        onClose={() => setTagsOpen(false)}
        tags={tags}
        // Only the notes that can be seen are counted, so a locked folder does not give itself away.
        counts={countNotesPerTag(shownNotes ?? [])}
        labels={labels.tagManager}
        pickerLabels={labels.colorPicker}
        recentColors={recentColors}
        onRename={(tagId, name) => renameTagNamed(tagId, name)}
        onChooseColor={(tagId, hex) => {
          void changeTagColor(tagId, hex)
          setRecentColors(addRecentColor(recentColors, hex))
        }}
        onDelete={(tagId) => void deleteTag(tagId)}
        onMerge={(fromId, intoId) => mergeTags(fromId, intoId)}
      />

      <SettingsWindow
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        labels={labels.settings}
      />
    </AppLayout>
  )
}
