import type { NotesScreenLabels } from '../features/notes/NotesScreen'

// Spanish.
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

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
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
  link: {
    button: 'Enlace',
    insertTitle: 'Insertar enlace',
    editTitle: 'Editar enlace',
    url: 'Dirección del enlace',
    urlHint: 'Por ejemplo: https://ejemplo.com',
    urlError: 'Escribe una dirección válida, por ejemplo https://ejemplo.com',
    text: 'Texto del enlace',
    textHint: 'Si lo dejas vacío, se muestra la dirección',
    save: 'Guardar',
    remove: 'Quitar enlace',
    cancel: 'Cancelar',
  },
}

export const es: NotesScreenLabels = {
  menu: 'Abrir menú',
  newNote: 'Nueva nota',
  emptyList: 'Todavía no hay notas',
  emptyFolder: 'Esta carpeta está vacía',
  noNoteSelected: 'Elige una nota o crea una nueva.',
  title: 'Título',
  content: 'Contenido',
  editorMath: {
    title: 'Editar fórmula',
    insertTitle: 'Insertar fórmula',
    field: 'Fórmula (LaTeX)',
    hint: 'Por ejemplo: x^2 + y^2 = z^2',
    preview: 'Vista previa',
    previewEmpty: 'Escribe la fórmula para verla aquí',
    previewError: 'La fórmula no es válida todavía',
    save: 'Guardar',
    delete: 'Borrar fórmula',
    cancel: 'Cancelar',
    menu: {
      button: 'Matemáticas',
      menu: 'Opciones de matemáticas',
      inline: 'Fórmula en línea',
      block: 'Fórmula en bloque',
      groups: { templates: 'Plantillas', greek: 'Letras griegas', operators: 'Operadores' },
      items: {
        fraction: 'Fracción',
        squareRoot: 'Raíz cuadrada',
        power: 'Potencia',
        subscript: 'Subíndice',
        sum: 'Sumatoria',
        integral: 'Integral',
        limit: 'Límite',
        pi: 'Pi',
        alpha: 'Alfa',
        beta: 'Beta',
        gamma: 'Gamma',
        delta: 'Delta',
        theta: 'Theta',
        lambda: 'Lambda',
        mu: 'Mu',
        sigma: 'Sigma',
        omega: 'Omega',
        lessOrEqual: 'Menor o igual',
        greaterOrEqual: 'Mayor o igual',
        notEqual: 'Distinto',
        approximately: 'Aproximadamente',
        plusMinus: 'Más o menos',
        times: 'Por',
        divide: 'Entre',
        infinity: 'Infinito',
        arrow: 'Flecha',
      },
    },
  },
  editorToolbar,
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
  settings: {
    open: 'Ajustes',
    title: 'Ajustes',
    close: 'Cerrar',
    back: 'Volver a los ajustes',
    sections: {
      appearance: 'Apariencia',
      notes: 'Notas',
      accessibility: 'Accesibilidad',
      language: 'Idioma',
      shortcuts: 'Atajos de teclado',
      about: 'Acerca de',
    },
    appearance: {
      themeTitle: 'Tema',
      themeDescription: 'Elige los colores de la aplicación.',
      themes: {
        system: { name: 'Como el dispositivo', description: 'Cambia solo entre claro y oscuro.' },
        light: { name: 'Claro', description: 'Fondo claro siempre.' },
        dark: { name: 'Oscuro', description: 'Fondo oscuro siempre.' },
      },
      textSizeTitle: 'Tamaño del texto',
      textSizeDescription: 'Tamaño de las letras al escribir tus notas.',
      textSizes: { small: 'Pequeño', normal: 'Normal', large: 'Grande' },
      accentTitle: 'Color de acento',
      accentDescription: 'El color de los botones y de lo que está seleccionado.',
      accents: {
        red: 'Rojo',
        orange: 'Naranja',
        green: 'Verde',
        teal: 'Turquesa',
        blue: 'Azul',
        violet: 'Violeta',
        pink: 'Rosa',
      },
      editorFontTitle: 'Fuente del editor',
      editorFontDescription: 'El tipo de letra de tus notas.',
      editorFonts: { sans: 'Sin serifa', serif: 'Con serifa', mono: 'Monoespaciada' },
      editorWidthTitle: 'Ancho del texto',
      editorWidthDescription: 'Qué tan ancha es la columna donde escribes.',
      editorWidths: { narrow: 'Estrecho', medium: 'Medio', wide: 'Ancho' },
    },
    notes: {
      sortTitle: 'Orden de las notas',
      sortDescription: 'Cómo se ordena la lista.',
      sorts: {
        edited: { name: 'Última edición', description: 'Las que editaste hace poco, primero.' },
        created: { name: 'Fecha de creación', description: 'Las más nuevas, primero.' },
        title: {
          name: 'Título (A–Z)',
          description: 'En orden alfabético; las que no tienen título, al final.',
        },
      },
      viewTitle: 'Aspecto de la lista',
      viewDescription: 'Qué muestra cada nota de la lista.',
      views: {
        title: { name: 'Solo el título', description: 'Una línea por nota.' },
        preview: {
          name: 'Título, fecha y avance',
          description: 'Muestra cuándo se escribió y el comienzo del texto.',
        },
      },
    },
    accessibility: {
      sizeTitle: 'Tamaño de la interfaz',
      sizeDescription:
        'Agranda o reduce los botones, los menús y los textos de toda la aplicación.',
      sizes: {
        compact: { name: 'Compacto', description: 'Más cosas en pantalla.' },
        normal: { name: 'Estándar', description: 'El tamaño de siempre.' },
        large: { name: 'Grande', description: 'Todo un poco más grande.' },
        xlarge: { name: 'Muy grande', description: 'Lo más grande, para leer sin esfuerzo.' },
      },
      motionTitle: 'Animaciones',
      motionDescription: 'Los movimientos y las transiciones de la aplicación.',
      motions: {
        system: {
          name: 'Como el dispositivo',
          description: 'Sigue el ajuste de reducir movimiento del sistema.',
        },
        reduced: { name: 'Reducidas', description: 'Sin transiciones ni movimiento.' },
        full: { name: 'Completas', description: 'Siempre con animaciones.' },
      },
    },
    language: {
      title: 'Idioma',
      description: 'El idioma de toda la aplicación.',
      system: 'Como el dispositivo',
    },
    about: {
      name: 'JustNotes',
      version: 'Versión',
      description: 'Notas sencillas que funcionan sin conexión, en el ordenador y en el celular.',
      offlineTitle: 'Sin conexión',
      offline: 'Puedes abrir, escribir, buscar y organizar tus notas sin internet.',
      syncTitle: 'Sincronización',
      sync: 'Todavía no hay cuentas: tus notas se guardan solo en este dispositivo.',
    },
    shortcuts: {
      title: 'Atajos de teclado',
      description:
        'Combinaciones de teclas para dar formato a tus notas. Puedes cambiar cada una por la que prefieras.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'Cambiar',
      recording: 'Pulsa las teclas nuevas…',
      restore: 'Restaurar',
      restoreAll: 'Restaurar todos',
      errors: {
        needsModifier: 'Usa Ctrl o Alt junto con otra tecla, para no escribir en la nota.',
        reserved: 'Esa combinación sirve para copiar, pegar o deshacer y no se puede usar.',
        conflict: (otherName) => `Esa combinación ya la usa «${otherName}».`,
      },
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
