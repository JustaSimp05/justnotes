import { useState } from 'react'
import { AppLayout } from '../../components/AppLayout'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { NoteEditor } from './NoteEditor'
import { NoteList } from './NoteList'
import { addNote, deleteNote, editNote } from './operations'
import { useNotes } from './useNotes'

export type NotesScreenLabels = {
  menu: string
  newNote: string
  untitled: string
  emptyList: string
  noNoteSelected: string
  title: string
  content: string
  deleteNote: string
  deleteTitle: string
  deleteMessage: string
  confirmDelete: string
  cancel: string
}

export type NotesScreenProps = {
  labels: NotesScreenLabels
}

export function NotesScreen({ labels }: NotesScreenProps) {
  const notes = useNotes()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const selectedNote = notes?.find((note) => note.id === selectedId)

  async function handleNewNote(closeSidebar: () => void) {
    const note = await addNote()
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
          {notes ? (
            <NoteList
              notes={notes}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedId(id)
                closeSidebar()
              }}
              untitledLabel={labels.untitled}
              emptyLabel={labels.emptyList}
            />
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
