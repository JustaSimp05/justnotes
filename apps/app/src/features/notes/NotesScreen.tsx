import { useMemo, useState } from 'react'
import { AppLayout } from '../../components/AppLayout'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { FolderManager } from '../folders/FolderManager'
import type { FolderManagerLabels } from '../folders/FolderManager'
import { buildFolderTree } from '../folders/folderTree'
import { FolderTreeView } from '../folders/FolderTreeView'
import { useFolders } from '../folders/useFolders'
import { NoteEditor } from './NoteEditor'
import { NoteList } from './NoteList'
import { addNote, deleteNote, editNote } from './operations'
import { useNotes } from './useNotes'

export type NotesScreenLabels = {
  menu: string
  newNote: string
  untitled: string
  emptyList: string
  emptyFolder: string
  noNoteSelected: string
  title: string
  content: string
  deleteNote: string
  deleteTitle: string
  deleteMessage: string
  confirmDelete: string
  cancel: string
  folders: string
  allNotes: string
  folderManager: FolderManagerLabels
}

export type NotesScreenProps = {
  labels: NotesScreenLabels
}

export function NotesScreen({ labels }: NotesScreenProps) {
  const notes = useNotes()
  const folders = useFolders()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const folderTree = useMemo(() => buildFolderTree(folders ?? []), [folders])

  // If the chosen folder no longer exists, fall back to "all notes".
  const activeFolderId = folders?.some((folder) => folder.id === selectedFolderId)
    ? selectedFolderId
    : null
  const selectedFolder = folders?.find((folder) => folder.id === activeFolderId) ?? null

  const visibleNotes = notes?.filter(
    (note) => activeFolderId === null || note.folderId === activeFolderId,
  )
  const selectedNote = notes?.find((note) => note.id === selectedId)

  async function handleNewNote(closeSidebar: () => void) {
    const note = await addNote({ folderId: activeFolderId })
    setSelectedId(note.id)
    closeSidebar()
  }

  async function handleConfirmDelete() {
    if (selectedNote) await deleteNote(selectedNote.id)
    setSelectedId(null)
    setConfirmingDelete(false)
  }

  return (
    <AppLayout
      menuLabel={labels.menu}
      sidebar={({ closeSidebar }) => (
        <div className="flex flex-col gap-2 p-3">
          <p className="px-1 pt-1 text-lg font-semibold">JustNotes</p>
          <Button onClick={() => handleNewNote(closeSidebar)}>{labels.newNote}</Button>
          <FolderTreeView
            nodes={folderTree}
            selectedId={activeFolderId}
            onSelect={setSelectedFolderId}
            label={labels.folders}
            allNotesLabel={labels.allNotes}
          />
          <FolderManager
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolderId}
            labels={labels.folderManager}
          />
          {visibleNotes ? (
            <div className="border-t border-line pt-1">
              <NoteList
                notes={visibleNotes}
                selectedId={selectedId}
                onSelect={(id) => {
                  setSelectedId(id)
                  closeSidebar()
                }}
                untitledLabel={labels.untitled}
                emptyLabel={activeFolderId === null ? labels.emptyList : labels.emptyFolder}
              />
            </div>
          ) : null}
        </div>
      )}
    >
      {selectedNote ? (
        <NoteEditor
          key={selectedNote.id}
          note={selectedNote}
          onChange={(changes) => editNote(selectedNote.id, changes)}
          onDelete={() => setConfirmingDelete(true)}
          titleLabel={labels.title}
          contentLabel={labels.content}
          deleteLabel={labels.deleteNote}
        />
      ) : (
        <p className="text-ink-muted">{labels.noNoteSelected}</p>
      )}

      <Modal
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title={labels.deleteTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>
              {labels.cancel}
            </Button>
            <Button onClick={handleConfirmDelete}>{labels.confirmDelete}</Button>
          </>
        }
      >
        <p className="text-ink-muted">{labels.deleteMessage}</p>
      </Modal>
    </AppLayout>
  )
}
