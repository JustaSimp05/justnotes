import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { pluralForm } from './plural'

// Portuguese, as written in Brazil.
// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `A pasta “${folder.name}” está vazia e será excluída.`
  }
  const parts: string[] = []
  if (contents.notes > 0) {
    parts.push(pluralForm('pt', contents.notes, { one: 'nota', other: 'notas' }))
  }
  if (contents.subfolders > 0) {
    parts.push(pluralForm('pt', contents.subfolders, { one: 'subpasta', other: 'subpastas' }))
  }
  const destination =
    folder.parentId === null ? 'vai para o nível principal' : 'vai para a pasta acima'
  return `A pasta “${folder.name}” será excluída. O conteúdo (${parts.join(' e ')}) não se perde: ${destination}.`
}

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
  label: 'Formatação do texto',
  actions: {
    undo: 'Desfazer',
    redo: 'Refazer',
    heading1: 'Título 1',
    heading2: 'Título 2',
    heading3: 'Título 3',
    bold: 'Negrito',
    italic: 'Itálico',
    underline: 'Sublinhado',
    strike: 'Tachado',
    code: 'Código',
    bulletList: 'Lista com marcadores',
    orderedList: 'Lista numerada',
    taskList: 'Lista de tarefas',
    outdent: 'Diminuir recuo',
    indent: 'Aumentar recuo',
    blockquote: 'Citação',
    codeBlock: 'Bloco de código',
    horizontalRule: 'Linha separadora',
  },
  link: {
    button: 'Link',
    insertTitle: 'Inserir link',
    editTitle: 'Editar link',
    url: 'Endereço do link',
    urlHint: 'Por exemplo: https://exemplo.com',
    urlError: 'Digite um endereço válido, por exemplo https://exemplo.com',
    text: 'Texto do link',
    textHint: 'Se você deixar vazio, o endereço será mostrado',
    save: 'Salvar',
    remove: 'Remover link',
    cancel: 'Cancelar',
  },
}

export const pt: NotesScreenLabels = {
  menu: 'Abrir menu',
  newNote: 'Nova nota',
  emptyList: 'Ainda não há notas',
  emptyFolder: 'Esta pasta está vazia',
  noNoteSelected: 'Escolha uma nota ou crie uma nova.',
  title: 'Título',
  content: 'Conteúdo',
  editorMath: {
    title: 'Editar fórmula',
    insertTitle: 'Inserir fórmula',
    field: 'Fórmula (LaTeX)',
    hint: 'Por exemplo: x^2 + y^2 = z^2',
    preview: 'Pré-visualização',
    previewEmpty: 'Digite a fórmula para vê-la aqui',
    previewError: 'A fórmula ainda não é válida',
    save: 'Salvar',
    delete: 'Excluir fórmula',
    cancel: 'Cancelar',
    menu: {
      button: 'Matemática',
      menu: 'Opções de matemática',
      inline: 'Fórmula na linha',
      block: 'Fórmula em bloco',
      groups: { templates: 'Modelos', greek: 'Letras gregas', operators: 'Operadores' },
      items: {
        fraction: 'Fração',
        squareRoot: 'Raiz quadrada',
        power: 'Potência',
        subscript: 'Subscrito',
        sum: 'Somatório',
        integral: 'Integral',
        limit: 'Limite',
        pi: 'Pi',
        alpha: 'Alfa',
        beta: 'Beta',
        gamma: 'Gama',
        delta: 'Delta',
        theta: 'Teta',
        lambda: 'Lambda',
        mu: 'Mi',
        sigma: 'Sigma',
        omega: 'Ômega',
        lessOrEqual: 'Menor ou igual',
        greaterOrEqual: 'Maior ou igual',
        notEqual: 'Diferente',
        approximately: 'Aproximadamente',
        plusMinus: 'Mais ou menos',
        times: 'Vezes',
        divide: 'Dividido por',
        infinity: 'Infinito',
        arrow: 'Seta',
      },
    },
  },
  editorToolbar,
  deleteNote: 'Excluir nota',
  deleteTitle: 'Excluir esta nota?',
  deleteMessage: 'A nota vai desaparecer da sua lista.',
  confirmDelete: 'Excluir',
  cancel: 'Cancelar',
  newFolderName: 'Nova pasta',
  rail: {
    label: 'Pastas',
    allNotes: 'Todas as notas',
    newFolder: 'Nova pasta',
    folderOptions: 'Opções da pasta',
    rename: 'Renomear',
    delete: 'Excluir pasta',
    colors: {
      red: 'Vermelho',
      orange: 'Laranja',
      green: 'Verde',
      teal: 'Turquesa',
      blue: 'Azul',
      violet: 'Violeta',
      pink: 'Rosa',
      gray: 'Cinza',
    },
  },
  settings: {
    open: 'Configurações',
    title: 'Configurações',
    close: 'Fechar',
    back: 'Voltar às configurações',
    sections: {
      appearance: 'Aparência',
      notes: 'Notas',
      accessibility: 'Acessibilidade',
      language: 'Idioma',
      shortcuts: 'Atalhos de teclado',
      about: 'Sobre',
    },
    appearance: {
      themeTitle: 'Tema',
      themeDescription: 'Escolha as cores do aplicativo.',
      themes: {
        system: {
          name: 'Como o dispositivo',
          description: 'Alterna sozinho entre claro e escuro.',
        },
        light: { name: 'Claro', description: 'Sempre com fundo claro.' },
        dark: { name: 'Escuro', description: 'Sempre com fundo escuro.' },
      },
      textSizeTitle: 'Tamanho do texto',
      textSizeDescription: 'Tamanho das letras ao escrever suas notas.',
      textSizes: { small: 'Pequeno', normal: 'Normal', large: 'Grande' },
      accentTitle: 'Cor de destaque',
      accentDescription: 'A cor dos botões e do que está selecionado.',
      accents: {
        red: 'Vermelho',
        orange: 'Laranja',
        green: 'Verde',
        teal: 'Turquesa',
        blue: 'Azul',
        violet: 'Violeta',
        pink: 'Rosa',
      },
      editorFontTitle: 'Fonte do editor',
      editorFontDescription: 'O tipo de letra das suas notas.',
      editorFonts: { sans: 'Sem serifa', serif: 'Com serifa', mono: 'Monoespaçada' },
      editorWidthTitle: 'Largura do texto',
      editorWidthDescription: 'Largura da coluna onde você escreve.',
      editorWidths: { narrow: 'Estreita', medium: 'Média', wide: 'Larga' },
    },
    notes: {
      sortTitle: 'Ordem das notas',
      sortDescription: 'Como a lista é ordenada.',
      sorts: {
        edited: { name: 'Última edição', description: 'As editadas há pouco vêm primeiro.' },
        created: { name: 'Data de criação', description: 'As mais novas vêm primeiro.' },
        title: {
          name: 'Título (A–Z)',
          description: 'Em ordem alfabética; as sem título ficam no fim.',
        },
      },
      viewTitle: 'Aparência da lista',
      viewDescription: 'O que cada nota da lista mostra.',
      views: {
        title: { name: 'Só o título', description: 'Uma linha por nota.' },
        preview: {
          name: 'Título, data e prévia',
          description: 'Mostra quando foi escrita e o começo do texto.',
        },
      },
    },
    accessibility: {
      sizeTitle: 'Tamanho da interface',
      sizeDescription: 'Aumenta ou diminui os botões, os menus e os textos de todo o aplicativo.',
      sizes: {
        compact: { name: 'Compacto', description: 'Mais coisas na tela.' },
        normal: { name: 'Padrão', description: 'O tamanho de sempre.' },
        large: { name: 'Grande', description: 'Tudo um pouco maior.' },
        xlarge: { name: 'Muito grande', description: 'O maior, para ler sem esforço.' },
      },
      motionTitle: 'Animações',
      motionDescription: 'Os movimentos e as transições do aplicativo.',
      motions: {
        system: {
          name: 'Como o dispositivo',
          description: 'Segue o ajuste de reduzir movimento do sistema.',
        },
        reduced: { name: 'Reduzidas', description: 'Sem transições nem movimento.' },
        full: { name: 'Completas', description: 'Sempre com animações.' },
      },
    },
    language: {
      title: 'Idioma',
      description: 'O idioma de todo o aplicativo.',
      system: 'Como o dispositivo',
    },
    about: {
      name: 'JustNotes',
      version: 'Versão',
      description: 'Notas simples que funcionam sem conexão, no computador e no celular.',
      offlineTitle: 'Sem conexão',
      offline: 'Você pode abrir, escrever, buscar e organizar suas notas sem internet.',
      syncTitle: 'Sincronização',
      sync: 'Ainda não há contas: suas notas ficam salvas apenas neste dispositivo.',
    },
    shortcuts: {
      title: 'Atalhos de teclado',
      description:
        'Combinações de teclas para formatar suas notas. Você pode trocar cada uma pela que preferir.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'Alterar',
      recording: 'Pressione as novas teclas…',
      restore: 'Restaurar',
      restoreAll: 'Restaurar todos',
      errors: {
        needsModifier: 'Use Ctrl ou Alt com outra tecla, para não escrever na nota.',
        reserved: 'Essa combinação serve para copiar, colar ou desfazer e não pode ser usada.',
        conflict: (otherName) => `Essa combinação já é usada por “${otherName}”.`,
      },
    },
  },
  noteList: {
    untitled: 'Sem título',
    options: 'Opções da nota',
    moreOptions: 'Mais opções da nota',
    moveToFolder: 'Mover para a pasta',
    noFolder: 'Sem pasta',
    unnamedFolder: 'Pasta sem nome',
    deleteNote: 'Excluir nota',
  },
  folderDialogs: {
    nameField: 'Nome',
    emptyName: 'Digite um nome para a pasta.',
    notFound: 'Essa pasta não existe mais.',
    createTitle: 'Criar pasta',
    create: 'Criar',
    renameTitle: 'Renomear pasta',
    save: 'Salvar',
    deleteTitle: 'Excluir esta pasta?',
    deleteConfirm: 'Excluir',
    deleteMessage: folderDeleteMessage,
  },
}
