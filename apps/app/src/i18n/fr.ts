import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { pluralForm } from './plural'

// French.
// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `Le dossier «\u00a0${folder.name}\u00a0» est vide et sera supprimé.`
  }
  const parts: string[] = []
  if (contents.notes > 0) {
    parts.push(pluralForm('fr', contents.notes, { one: 'note', other: 'notes' }))
  }
  if (contents.subfolders > 0) {
    parts.push(
      pluralForm('fr', contents.subfolders, { one: 'sous-dossier', other: 'sous-dossiers' }),
    )
  }
  const destination =
    folder.parentId === null ? 'passe au niveau principal' : 'passe au dossier du dessus'
  return `Le dossier «\u00a0${folder.name}\u00a0» sera supprimé. Son contenu (${parts.join(' et ')}) n’est pas perdu\u00a0: il ${destination}.`
}

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
  label: 'Mise en forme du texte',
  actions: {
    undo: 'Annuler',
    redo: 'Rétablir',
    heading1: 'Titre 1',
    heading2: 'Titre 2',
    heading3: 'Titre 3',
    bold: 'Gras',
    italic: 'Italique',
    underline: 'Souligné',
    strike: 'Barré',
    code: 'Code',
    bulletList: 'Liste à puces',
    orderedList: 'Liste numérotée',
    taskList: 'Liste de tâches',
    outdent: 'Diminuer le retrait',
    indent: 'Augmenter le retrait',
    blockquote: 'Citation',
    codeBlock: 'Bloc de code',
    horizontalRule: 'Ligne de séparation',
  },
  link: {
    button: 'Lien',
    insertTitle: 'Insérer un lien',
    editTitle: 'Modifier le lien',
    url: 'Adresse du lien',
    urlHint: 'Par exemple\u00a0: https://exemple.com',
    urlError: 'Saisissez une adresse valide, par exemple https://exemple.com',
    text: 'Texte du lien',
    textHint: 'Si vous le laissez vide, l’adresse est affichée',
    save: 'Enregistrer',
    remove: 'Supprimer le lien',
    cancel: 'Annuler',
  },
}

export const fr: NotesScreenLabels = {
  menu: 'Ouvrir le menu',
  newNote: 'Nouvelle note',
  emptyList: 'Aucune note pour le moment',
  emptyFolder: 'Ce dossier est vide',
  noNoteSelected: 'Choisissez une note ou créez-en une nouvelle.',
  title: 'Titre',
  content: 'Contenu',
  editorMath: {
    title: 'Modifier la formule',
    insertTitle: 'Insérer une formule',
    field: 'Formule (LaTeX)',
    hint: 'Par exemple\u00a0: x^2 + y^2 = z^2',
    preview: 'Aperçu',
    previewEmpty: 'Saisissez la formule pour la voir ici',
    previewError: 'La formule n’est pas encore valide',
    save: 'Enregistrer',
    delete: 'Supprimer la formule',
    cancel: 'Annuler',
    menu: {
      button: 'Maths',
      menu: 'Options mathématiques',
      inline: 'Formule en ligne',
      block: 'Formule en bloc',
      groups: { templates: 'Modèles', greek: 'Lettres grecques', operators: 'Opérateurs' },
      items: {
        fraction: 'Fraction',
        squareRoot: 'Racine carrée',
        power: 'Puissance',
        subscript: 'Indice',
        sum: 'Somme',
        integral: 'Intégrale',
        limit: 'Limite',
        pi: 'Pi',
        alpha: 'Alpha',
        beta: 'Bêta',
        gamma: 'Gamma',
        delta: 'Delta',
        theta: 'Thêta',
        lambda: 'Lambda',
        mu: 'Mu',
        sigma: 'Sigma',
        omega: 'Oméga',
        lessOrEqual: 'Inférieur ou égal',
        greaterOrEqual: 'Supérieur ou égal',
        notEqual: 'Différent',
        approximately: 'Environ égal',
        plusMinus: 'Plus ou moins',
        times: 'Fois',
        divide: 'Divisé par',
        infinity: 'Infini',
        arrow: 'Flèche',
      },
    },
  },
  editorToolbar,
  deleteNote: 'Supprimer la note',
  deleteTitle: 'Supprimer cette note\u00a0?',
  deleteMessage: 'La note disparaîtra de votre liste.',
  confirmDelete: 'Supprimer',
  cancel: 'Annuler',
  newFolderName: 'Nouveau dossier',
  rail: {
    label: 'Dossiers',
    allNotes: 'Toutes les notes',
    newFolder: 'Nouveau dossier',
    folderOptions: 'Options du dossier',
    rename: 'Renommer',
    delete: 'Supprimer le dossier',
    colors: {
      red: 'Rouge',
      orange: 'Orange',
      green: 'Vert',
      teal: 'Turquoise',
      blue: 'Bleu',
      violet: 'Violet',
      pink: 'Rose',
      gray: 'Gris',
    },
  },
  lock: {
    title: 'JustNotes est verrouillé',
    description: 'Saisissez votre code PIN pour ouvrir vos notes.',
    pin: 'Code PIN',
    unlock: 'Déverrouiller',
    wrong: 'Code PIN incorrect.',
    waiting: (seconds) => `Trop d’essais. Attendez ${seconds} s.`,
  },
  settings: {
    open: 'Paramètres',
    title: 'Paramètres',
    close: 'Fermer',
    back: 'Retour aux paramètres',
    sections: {
      appearance: 'Apparence',
      notes: 'Notes',
      accessibility: 'Accessibilité',
      security: 'Sécurité',
      language: 'Langue',
      shortcuts: 'Raccourcis clavier',
      about: 'À propos',
    },
    appearance: {
      themeTitle: 'Thème',
      themeDescription: 'Choisissez les couleurs de l’application.',
      themes: {
        system: { name: 'Comme l’appareil', description: 'Passe seul du clair au sombre.' },
        light: { name: 'Clair', description: 'Toujours un fond clair.' },
        dark: { name: 'Sombre', description: 'Toujours un fond sombre.' },
      },
      textSizeTitle: 'Taille du texte',
      textSizeDescription: 'Taille des lettres quand vous écrivez vos notes.',
      textSizes: { small: 'Petite', normal: 'Normale', large: 'Grande' },
      accentTitle: 'Couleur d’accent',
      accentDescription: 'La couleur des boutons et de ce qui est sélectionné.',
      accents: {
        red: 'Rouge',
        orange: 'Orange',
        green: 'Vert',
        teal: 'Turquoise',
        blue: 'Bleu',
        violet: 'Violet',
        pink: 'Rose',
      },
      editorFontTitle: 'Police de l’éditeur',
      editorFontDescription: 'La police de vos notes.',
      editorFonts: { sans: 'Sans empattement', serif: 'Avec empattement', mono: 'Monospace' },
      editorWidthTitle: 'Largeur du texte',
      editorWidthDescription: 'Largeur de la colonne où vous écrivez.',
      editorWidths: { narrow: 'Étroite', medium: 'Moyenne', wide: 'Large' },
    },
    notes: {
      sortTitle: 'Ordre des notes',
      sortDescription: 'La façon dont la liste est triée.',
      sorts: {
        edited: {
          name: 'Dernière modification',
          description: 'Les plus récemment modifiées en premier.',
        },
        created: { name: 'Date de création', description: 'Les plus récentes en premier.' },
        title: {
          name: 'Titre (A–Z)',
          description: 'Par ordre alphabétique, celles sans titre à la fin.',
        },
      },
      viewTitle: 'Aspect de la liste',
      viewDescription: 'Ce que chaque note de la liste affiche.',
      views: {
        title: { name: 'Titre seul', description: 'Une ligne par note.' },
        preview: {
          name: 'Titre, date et aperçu',
          description: 'Indique quand elle a été écrite et le début du texte.',
        },
      },
    },
    accessibility: {
      sizeTitle: 'Taille de l’interface',
      sizeDescription:
        'Agrandit ou réduit les boutons, les menus et les textes de toute l’application.',
      sizes: {
        compact: { name: 'Compacte', description: 'Plus de contenu à l’écran.' },
        normal: { name: 'Standard', description: 'La taille habituelle.' },
        large: { name: 'Grande', description: 'Tout est un peu plus grand.' },
        xlarge: { name: 'Très grande', description: 'La plus grande, pour lire sans effort.' },
      },
      motionTitle: 'Animations',
      motionDescription: 'Les mouvements et les transitions de l’application.',
      motions: {
        system: {
          name: 'Comme l’appareil',
          description: 'Suit le réglage de réduction des animations du système.',
        },
        reduced: { name: 'Réduites', description: 'Sans transitions ni mouvement.' },
        full: { name: 'Complètes', description: 'Toujours avec des animations.' },
      },
    },
    security: {
      title: 'Verrouillage par code PIN',
      description: 'Demande un code PIN à chaque ouverture de l’application.',
      statusOff: 'L’application n’est pas verrouillée.',
      statusOn: 'L’application demande le code PIN à son ouverture.',
      set: 'Définir le code PIN',
      change: 'Changer le code PIN',
      remove: 'Supprimer le code PIN',
      current: 'Code PIN actuel',
      new: 'Nouveau code PIN',
      confirm: 'Répétez le code PIN',
      hint: 'De 4 à 8 chiffres.',
      save: 'Enregistrer',
      cancel: 'Annuler',
      confirmRemove: 'Supprimer',
      errors: {
        invalid: 'Le code PIN doit comporter de 4 à 8 chiffres.',
        mismatch: 'Les codes PIN ne correspondent pas.',
        wrong: 'Ce n’est pas le code PIN actuel.',
        waiting: (seconds) => `Trop d’essais. Attendez ${seconds} s.`,
      },
      notice:
        'Le code PIN masque vos notes à l’ouverture de l’application, mais ne les chiffre pas. Pour l’instant, il est impossible de le récupérer en cas d’oubli.',
    },
    language: {
      title: 'Langue',
      description: 'La langue de toute l’application.',
      system: 'Comme l’appareil',
    },
    about: {
      name: 'JustNotes',
      version: 'Version',
      description:
        'Des notes simples qui fonctionnent hors connexion, sur ordinateur et sur téléphone.',
      offlineTitle: 'Hors connexion',
      offline: 'Vous pouvez ouvrir, écrire, chercher et organiser vos notes sans internet.',
      syncTitle: 'Synchronisation',
      sync: 'Il n’y a pas encore de comptes\u00a0: vos notes sont enregistrées uniquement sur cet appareil.',
    },
    shortcuts: {
      title: 'Raccourcis clavier',
      description:
        'Combinaisons de touches pour mettre en forme vos notes. Vous pouvez changer chacune d’elles.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'Modifier',
      recording: 'Appuyez sur les nouvelles touches…',
      restore: 'Rétablir',
      restoreAll: 'Tout rétablir',
      errors: {
        needsModifier:
          'Utilisez Ctrl ou Alt avec une autre touche, pour ne rien écrire dans la note.',
        reserved:
          'Cette combinaison sert à copier, coller ou annuler et ne peut pas être utilisée.',
        conflict: (otherName) =>
          `Cette combinaison est déjà utilisée par «\u00a0${otherName}\u00a0».`,
      },
    },
  },
  noteList: {
    untitled: 'Sans titre',
    options: 'Options de la note',
    moreOptions: 'Plus d’options pour la note',
    moveToFolder: 'Déplacer vers un dossier',
    noFolder: 'Sans dossier',
    unnamedFolder: 'Dossier sans nom',
    deleteNote: 'Supprimer la note',
  },
  folderDialogs: {
    nameField: 'Nom',
    emptyName: 'Saisissez un nom pour le dossier.',
    notFound: 'Ce dossier n’existe plus.',
    createTitle: 'Créer un dossier',
    create: 'Créer',
    renameTitle: 'Renommer le dossier',
    save: 'Enregistrer',
    deleteTitle: 'Supprimer ce dossier\u00a0?',
    deleteConfirm: 'Supprimer',
    deleteMessage: folderDeleteMessage,
  },
}
