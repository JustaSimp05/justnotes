import type { NotesScreenLabels } from '../features/notes/NotesScreen'
import { pluralForm } from './plural'

// Russian.
// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `Папка «${folder.name}» пуста и будет удалена.`
  }
  const parts: string[] = []
  if (contents.notes > 0) {
    parts.push(
      pluralForm('ru', contents.notes, {
        one: 'заметка',
        few: 'заметки',
        many: 'заметок',
        other: 'заметки',
      }),
    )
  }
  if (contents.subfolders > 0) {
    parts.push(
      pluralForm('ru', contents.subfolders, {
        one: 'вложенная папка',
        few: 'вложенные папки',
        many: 'вложенных папок',
        other: 'вложенной папки',
      }),
    )
  }
  const destination =
    folder.parentId === null ? 'переходит на верхний уровень' : 'переходит в папку выше'
  return `Папка «${folder.name}» будет удалена. Её содержимое (${parts.join(' и ')}) не пропадёт: оно ${destination}.`
}

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
  label: 'Форматирование текста',
  actions: {
    undo: 'Отменить',
    redo: 'Повторить',
    heading1: 'Заголовок 1',
    heading2: 'Заголовок 2',
    heading3: 'Заголовок 3',
    bold: 'Жирный',
    italic: 'Курсив',
    underline: 'Подчёркнутый',
    strike: 'Зачёркнутый',
    code: 'Код',
    bulletList: 'Маркированный список',
    orderedList: 'Нумерованный список',
    taskList: 'Список задач',
    outdent: 'Уменьшить отступ',
    indent: 'Увеличить отступ',
    blockquote: 'Цитата',
    codeBlock: 'Блок кода',
    horizontalRule: 'Разделительная линия',
  },
  link: {
    button: 'Ссылка',
    insertTitle: 'Вставить ссылку',
    editTitle: 'Изменить ссылку',
    url: 'Адрес ссылки',
    urlHint: 'Например: https://example.com',
    urlError: 'Введите правильный адрес, например https://example.com',
    text: 'Текст ссылки',
    textHint: 'Если оставить пустым, будет показан адрес',
    save: 'Сохранить',
    remove: 'Удалить ссылку',
    cancel: 'Отмена',
  },
}

export const ru: NotesScreenLabels = {
  menu: 'Открыть меню',
  newNote: 'Новая заметка',
  emptyList: 'Заметок пока нет',
  emptyFolder: 'Эта папка пуста',
  noNoteSelected: 'Выберите заметку или создайте новую.',
  title: 'Заголовок',
  content: 'Содержимое',
  editorMath: {
    title: 'Изменить формулу',
    insertTitle: 'Вставить формулу',
    field: 'Формула (LaTeX)',
    hint: 'Например: x^2 + y^2 = z^2',
    preview: 'Предпросмотр',
    previewEmpty: 'Введите формулу, чтобы увидеть её здесь',
    previewError: 'Формула пока неверна',
    save: 'Сохранить',
    delete: 'Удалить формулу',
    cancel: 'Отмена',
    menu: {
      button: 'Математика',
      menu: 'Параметры математики',
      inline: 'Формула в строке',
      block: 'Формула в блоке',
      groups: { templates: 'Шаблоны', greek: 'Греческие буквы', operators: 'Операторы' },
      items: {
        fraction: 'Дробь',
        squareRoot: 'Квадратный корень',
        power: 'Степень',
        subscript: 'Нижний индекс',
        sum: 'Сумма',
        integral: 'Интеграл',
        limit: 'Предел',
        pi: 'Пи',
        alpha: 'Альфа',
        beta: 'Бета',
        gamma: 'Гамма',
        delta: 'Дельта',
        theta: 'Тета',
        lambda: 'Лямбда',
        mu: 'Мю',
        sigma: 'Сигма',
        omega: 'Омега',
        lessOrEqual: 'Меньше или равно',
        greaterOrEqual: 'Больше или равно',
        notEqual: 'Не равно',
        approximately: 'Приблизительно',
        plusMinus: 'Плюс-минус',
        times: 'Умножить',
        divide: 'Разделить',
        infinity: 'Бесконечность',
        arrow: 'Стрелка',
      },
    },
  },
  editorToolbar,
  deleteNote: 'Удалить заметку',
  deleteTitle: 'Удалить эту заметку?',
  deleteMessage: 'Заметка исчезнет из вашего списка.',
  confirmDelete: 'Удалить',
  cancel: 'Отмена',
  newFolderName: 'Новая папка',
  rail: {
    label: 'Папки',
    allNotes: 'Все заметки',
    newFolder: 'Новая папка',
    folderOptions: 'Параметры папки',
    rename: 'Переименовать',
    delete: 'Удалить папку',
    colors: {
      red: 'Красный',
      orange: 'Оранжевый',
      green: 'Зелёный',
      teal: 'Бирюзовый',
      blue: 'Синий',
      violet: 'Фиолетовый',
      pink: 'Розовый',
      gray: 'Серый',
    },
  },
  lock: {
    title: 'JustNotes заблокирован',
    description: 'Введите PIN-код, чтобы открыть заметки.',
    pin: 'PIN-код',
    unlock: 'Разблокировать',
    wrong: 'Неверный PIN-код.',
    waiting: (seconds) => `Слишком много попыток. Подождите ${seconds} с.`,
  },
  settings: {
    open: 'Настройки',
    title: 'Настройки',
    close: 'Закрыть',
    back: 'Назад к настройкам',
    sections: {
      appearance: 'Внешний вид',
      notes: 'Заметки',
      accessibility: 'Специальные возможности',
      security: 'Безопасность',
      language: 'Язык',
      shortcuts: 'Сочетания клавиш',
      about: 'О приложении',
    },
    appearance: {
      themeTitle: 'Тема',
      themeDescription: 'Выберите цвета приложения.',
      themes: {
        system: {
          name: 'Как на устройстве',
          description: 'Сама переключается между светлой и тёмной.',
        },
        light: { name: 'Светлая', description: 'Всегда светлый фон.' },
        dark: { name: 'Тёмная', description: 'Всегда тёмный фон.' },
      },
      textSizeTitle: 'Размер текста',
      textSizeDescription: 'Размер букв, когда вы пишете заметки.',
      textSizes: { small: 'Маленький', normal: 'Обычный', large: 'Большой' },
      accentTitle: 'Цвет акцента',
      accentDescription: 'Цвет кнопок и выбранных элементов.',
      accents: {
        red: 'Красный',
        orange: 'Оранжевый',
        green: 'Зелёный',
        teal: 'Бирюзовый',
        blue: 'Синий',
        violet: 'Фиолетовый',
        pink: 'Розовый',
      },
      editorFontTitle: 'Шрифт редактора',
      editorFontDescription: 'Шрифт ваших заметок.',
      editorFonts: { sans: 'Без засечек', serif: 'С засечками', mono: 'Моноширинный' },
      editorWidthTitle: 'Ширина текста',
      editorWidthDescription: 'Ширина колонки, в которой вы пишете.',
      editorWidths: { narrow: 'Узкая', medium: 'Средняя', wide: 'Широкая' },
    },
    notes: {
      sortTitle: 'Порядок заметок',
      sortDescription: 'Как отсортирован список.',
      sorts: {
        edited: { name: 'Последнее изменение', description: 'Недавно изменённые идут первыми.' },
        created: { name: 'Дата создания', description: 'Самые новые идут первыми.' },
        title: {
          name: 'Название (А–Я)',
          description: 'По алфавиту, заметки без названия в конце.',
        },
      },
      viewTitle: 'Вид списка',
      viewDescription: 'Что показывает каждая заметка в списке.',
      views: {
        title: { name: 'Только название', description: 'Одна строка на заметку.' },
        preview: {
          name: 'Название, дата и начало',
          description: 'Показывает, когда заметка написана, и начало текста.',
        },
      },
    },
    accessibility: {
      sizeTitle: 'Размер интерфейса',
      sizeDescription: 'Увеличивает или уменьшает кнопки, меню и тексты во всём приложении.',
      sizes: {
        compact: { name: 'Компактный', description: 'Больше всего на экране.' },
        normal: { name: 'Стандартный', description: 'Привычный размер.' },
        large: { name: 'Крупный', description: 'Всё немного крупнее.' },
        xlarge: { name: 'Очень крупный', description: 'Самый крупный, чтобы читать без усилий.' },
      },
      motionTitle: 'Анимации',
      motionDescription: 'Движения и переходы в приложении.',
      motions: {
        system: {
          name: 'Как на устройстве',
          description: 'Следует настройке системы об уменьшении движения.',
        },
        reduced: { name: 'Уменьшенные', description: 'Без переходов и движения.' },
        full: { name: 'Полные', description: 'Всегда с анимацией.' },
      },
    },
    security: {
      title: 'Блокировка PIN-кодом',
      description: 'Запрашивает PIN-код при каждом открытии приложения.',
      statusOff: 'Приложение не заблокировано.',
      statusOn: 'Приложение запрашивает PIN-код при открытии.',
      set: 'Задать PIN-код',
      change: 'Изменить PIN-код',
      remove: 'Удалить PIN-код',
      current: 'Текущий PIN-код',
      new: 'Новый PIN-код',
      confirm: 'Повторите PIN-код',
      hint: 'От 4 до 8 цифр.',
      save: 'Сохранить',
      cancel: 'Отмена',
      confirmRemove: 'Удалить',
      errors: {
        invalid: 'PIN-код должен содержать от 4 до 8 цифр.',
        mismatch: 'PIN-коды не совпадают.',
        wrong: 'Это не текущий PIN-код.',
        waiting: (seconds) => `Слишком много попыток. Подождите ${seconds} с.`,
      },
      notice:
        'PIN-код скрывает заметки при открытии приложения, но не шифрует их. Пока восстановить его, если забудете, нельзя.',
    },
    language: {
      title: 'Язык',
      description: 'Язык всего приложения.',
      system: 'Как на устройстве',
    },
    about: {
      name: 'JustNotes',
      version: 'Версия',
      description: 'Простые заметки, которые работают без интернета, на компьютере и на телефоне.',
      offlineTitle: 'Без интернета',
      offline: 'Вы можете открывать, писать, искать и упорядочивать заметки без интернета.',
      syncTitle: 'Синхронизация',
      sync: 'Учётных записей пока нет: ваши заметки хранятся только на этом устройстве.',
    },
    shortcuts: {
      title: 'Сочетания клавиш',
      description:
        'Сочетания клавиш для форматирования заметок. Каждое можно заменить на любое другое.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'Изменить',
      recording: 'Нажмите новые клавиши…',
      restore: 'Сбросить',
      restoreAll: 'Сбросить все',
      errors: {
        needsModifier:
          'Используйте Ctrl или Alt с другой клавишей, чтобы ничего не писать в заметку.',
        reserved:
          'Это сочетание нужно для копирования, вставки или отмены, его нельзя использовать.',
        conflict: (otherName) => `Это сочетание уже используется для «${otherName}».`,
      },
    },
  },
  noteList: {
    untitled: 'Без названия',
    options: 'Параметры заметки',
    moreOptions: 'Другие параметры заметки',
    moveToFolder: 'Переместить в папку',
    noFolder: 'Без папки',
    unnamedFolder: 'Папка без названия',
    deleteNote: 'Удалить заметку',
  },
  folderDialogs: {
    nameField: 'Название',
    emptyName: 'Введите название папки.',
    notFound: 'Этой папки больше нет.',
    createTitle: 'Создать папку',
    create: 'Создать',
    renameTitle: 'Переименовать папку',
    save: 'Сохранить',
    deleteTitle: 'Удалить эту папку?',
    deleteConfirm: 'Удалить',
    deleteMessage: folderDeleteMessage,
  },
}
