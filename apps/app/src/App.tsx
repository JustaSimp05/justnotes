import { NotesScreen } from './features/notes/NotesScreen'
import type { NotesScreenLabels } from './features/notes/NotesScreen'

function countLabel(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `La carpeta «${folder.name}» está vacía y se borrará.`
  }
  const parts: string[] = []
  if (contents.notes > 0) parts.push(countLabel(contents.notes, 'nota', 'notas'))
  if (contents.subfolders > 0) {
    parts.push(countLabel(contents.subfolders, 'subcarpeta', 'subcarpetas'))
  }
  const destination =
    folder.parentId === null ? 'pasa al nivel principal' : 'pasa a la carpeta de arriba'
  return `Se borrará la carpeta «${folder.name}». Su contenido (${parts.join(' y ')}) no se pierde: ${destination}.`
}

// All the texts of the screen live here, so the language can be changed in one place.
const labels: NotesScreenLabels = {
  menu: 'Abrir menú',
  newNote: 'Nueva nota',
  emptyList: 'Todavía no hay notas',
  emptyFolder: 'Esta carpeta está vacía',
  noNoteSelected: 'Elige una nota o crea una nueva.',
  title: 'Título',
  content: 'Contenido',
  editorMath: {
    title: 'Editar fórmula',
    field: 'Fórmula (LaTeX)',
    hint: 'Por ejemplo: x^2 + y^2 = z^2',
    save: 'Guardar',
    delete: 'Borrar fórmula',
    cancel: 'Cancelar',
  },
  editorToolbar: {
    label: 'Formato del texto',
    actions: {
      undo: 'Deshacer',
      redo: 'Rehacer',
      heading1: 'Título 1',
      heading2: 'Título 2',
      heading3: 'Título 3',
      bold: 'Negrita',
      italic: 'Cursiva',
      underline: 'Subrayado',
      strike: 'Tachado',
      code: 'Código',
      bulletList: 'Lista con viñetas',
      orderedList: 'Lista numerada',
      taskList: 'Lista de tareas',
      outdent: 'Reducir sangría',
      indent: 'Aumentar sangría',
      blockquote: 'Cita',
      codeBlock: 'Bloque de código',
      horizontalRule: 'Línea separadora',
    },
  },
  deleteNote: 'Borrar nota',
  deleteTitle: '¿Borrar esta nota?',
  deleteMessage: 'La nota desaparecerá de tu lista.',
  confirmDelete: 'Borrar',
  cancel: 'Cancelar',
  newFolderName: 'Carpeta nueva',
  rail: {
    label: 'Carpetas',
    allNotes: 'Todas las notas',
    newFolder: 'Nueva carpeta',
    folderOptions: 'Opciones de la carpeta',
    rename: 'Renombrar',
    delete: 'Borrar carpeta',
    colors: {
      red: 'Rojo',
      orange: 'Naranja',
      green: 'Verde',
      teal: 'Turquesa',
      blue: 'Azul',
      violet: 'Violeta',
      pink: 'Rosa',
      gray: 'Gris',
    },
  },
  noteList: {
    untitled: 'Sin título',
    options: 'Opciones de la nota',
    moreOptions: 'Más opciones de la nota',
    moveToFolder: 'Mover a carpeta',
    noFolder: 'Sin carpeta',
    unnamedFolder: 'Carpeta sin nombre',
    deleteNote: 'Borrar nota',
  },
  folderDialogs: {
    nameField: 'Nombre',
    emptyName: 'Escribe un nombre para la carpeta.',
    notFound: 'Esa carpeta ya no existe.',
    createTitle: 'Crear carpeta',
    create: 'Crear',
    renameTitle: 'Renombrar carpeta',
    save: 'Guardar',
    deleteTitle: '¿Borrar esta carpeta?',
    deleteConfirm: 'Borrar',
    deleteMessage: folderDeleteMessage,
  },
}

export default function App() {
  return <NotesScreen labels={labels} />
}
