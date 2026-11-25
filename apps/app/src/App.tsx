import { NotesScreen } from './features/notes/NotesScreen'
import type { NotesScreenLabels } from './features/notes/NotesScreen'

// All the texts of the screen live here, so the language can be changed in one place.
const labels: NotesScreenLabels = {
  menu: 'Abrir menú',
  newNote: 'Nueva nota',
  untitled: 'Sin título',
  emptyList: 'Todavía no hay notas',
  noNoteSelected: 'Elige una nota o crea una nueva.',
  title: 'Título',
  content: 'Contenido',
  deleteNote: 'Borrar nota',
  deleteTitle: '¿Borrar esta nota?',
  deleteMessage: 'La nota desaparecerá de tu lista.',
  confirmDelete: 'Borrar',
  cancel: 'Cancelar',
}

export default function App() {
  return <NotesScreen labels={labels} />
}
