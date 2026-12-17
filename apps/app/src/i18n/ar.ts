import type { NotesScreenLabels } from '../features/notes/NotesScreen'

// Arabic (Modern Standard). It is written from right to left.
const plural = new Intl.PluralRules('ar')

// Arabic has six plural forms, and the number is left out for one and two ("ملاحظتان" is "two notes").
function countNotes(count: number): string {
  switch (plural.select(count)) {
    case 'one':
      return 'ملاحظة واحدة'
    case 'two':
      return 'ملاحظتان'
    case 'few':
      return `${count} ملاحظات`
    default:
      return `${count} ملاحظة`
  }
}

function countSubfolders(count: number): string {
  switch (plural.select(count)) {
    case 'one':
      return 'مجلد فرعي واحد'
    case 'two':
      return 'مجلدان فرعيان'
    case 'few':
      return `${count} مجلدات فرعية`
    default:
      return `${count} مجلدًا فرعيًا`
  }
}

// Tells the user what happens to the content of a folder that is about to be deleted.
const folderDeleteMessage: NotesScreenLabels['folderDialogs']['deleteMessage'] = (
  folder,
  contents,
) => {
  if (contents.notes === 0 && contents.subfolders === 0) {
    return `المجلد «${folder.name}» فارغ وسيُحذف.`
  }
  const parts: string[] = []
  if (contents.notes > 0) parts.push(countNotes(contents.notes))
  if (contents.subfolders > 0) parts.push(countSubfolders(contents.subfolders))
  const destination =
    folder.parentId === null ? 'سينتقل إلى المستوى الرئيسي' : 'سينتقل إلى المجلد الأعلى'
  return `سيُحذف المجلد «${folder.name}». محتواه (${parts.join(' و')}) لن يضيع: ${destination}.`
}

const editorToolbar: NotesScreenLabels['editorToolbar'] = {
  label: 'تنسيق النص',
  actions: {
    undo: 'تراجع',
    redo: 'إعادة',
    heading1: 'عنوان 1',
    heading2: 'عنوان 2',
    heading3: 'عنوان 3',
    bold: 'غامق',
    italic: 'مائل',
    underline: 'تسطير',
    strike: 'يتوسطه خط',
    code: 'رمز برمجي',
    bulletList: 'قائمة نقطية',
    orderedList: 'قائمة مرقّمة',
    taskList: 'قائمة مهام',
    outdent: 'تقليل المسافة البادئة',
    indent: 'زيادة المسافة البادئة',
    blockquote: 'اقتباس',
    codeBlock: 'كتلة رمز برمجي',
    horizontalRule: 'خط فاصل',
  },
  image: {
    alt: 'صورة',
    missing: 'الصورة غير متاحة',
    button: 'إدراج صورة',
    notImage: 'هذا الملف ليس صورة',
    failed: 'تعذّرت إضافة الصورة',
    size: 'حجم الصورة',
    resizeHandle: 'تغيير حجم الصورة',
    caption: 'تعليق توضيحي',
    captionPlaceholder: 'اكتب تعليقًا توضيحيًا…',
  },
  link: {
    button: 'رابط',
    insertTitle: 'إدراج رابط',
    editTitle: 'تعديل الرابط',
    url: 'عنوان الرابط',
    urlHint: 'مثال: https://example.com',
    urlError: 'أدخل عنوانًا صحيحًا، مثل https://example.com',
    open: 'فتح الرابط',
    text: 'نص الرابط',
    textHint: 'إذا تركته فارغًا يظهر العنوان',
    save: 'حفظ',
    remove: 'إزالة الرابط',
    cancel: 'إلغاء',
  },
}

export const ar: NotesScreenLabels = {
  menu: 'فتح القائمة',
  newNote: 'ملاحظة جديدة',
  emptyList: 'لا توجد ملاحظات بعد',
  emptyFolder: 'هذا المجلد فارغ',
  noNoteSelected: 'اختر ملاحظة أو أنشئ واحدة جديدة.',
  title: 'العنوان',
  content: 'المحتوى',
  editorMath: {
    title: 'تعديل المعادلة',
    insertTitle: 'إدراج معادلة',
    field: 'المعادلة (LaTeX)',
    hint: 'مثال: x^2 + y^2 = z^2',
    preview: 'معاينة',
    previewEmpty: 'اكتب المعادلة لتراها هنا',
    previewError: 'المعادلة غير صالحة بعد',
    save: 'حفظ',
    delete: 'حذف المعادلة',
    cancel: 'إلغاء',
    menu: {
      button: 'الرياضيات',
      menu: 'خيارات الرياضيات',
      inline: 'معادلة داخل السطر',
      block: 'معادلة في كتلة',
      groups: { templates: 'قوالب', greek: 'أحرف يونانية', operators: 'عوامل' },
      items: {
        fraction: 'كسر',
        squareRoot: 'جذر تربيعي',
        power: 'أس',
        subscript: 'رمز سفلي',
        sum: 'مجموع',
        integral: 'تكامل',
        limit: 'نهاية',
        pi: 'باي',
        alpha: 'ألفا',
        beta: 'بيتا',
        gamma: 'غاما',
        delta: 'دلتا',
        theta: 'ثيتا',
        lambda: 'لامدا',
        mu: 'ميو',
        sigma: 'سيغما',
        omega: 'أوميغا',
        lessOrEqual: 'أصغر من أو يساوي',
        greaterOrEqual: 'أكبر من أو يساوي',
        notEqual: 'لا يساوي',
        approximately: 'يساوي تقريبًا',
        plusMinus: 'زائد أو ناقص',
        times: 'ضرب',
        divide: 'قسمة',
        infinity: 'ما لا نهاية',
        arrow: 'سهم',
      },
    },
  },
  editorToolbar,
  deleteNote: 'حذف الملاحظة',
  deleteTitle: 'حذف هذه الملاحظة؟',
  deleteMessage: 'ستنتقل الملاحظة إلى سلة المحذوفات ويمكنك استعادتها منها.',
  confirmDelete: 'حذف',
  cancel: 'إلغاء',
  newFolderName: 'مجلد جديد',
  rail: {
    conflict: 'يوجد تعارض',
    label: 'المجلدات',
    allNotes: 'كل الملاحظات',
    newFolder: 'مجلد جديد',
    folderOptions: 'خيارات المجلد',
    rename: 'إعادة تسمية',
    delete: 'حذف المجلد',
    setPin: 'تعيين رمز PIN',
    changePin: 'تغيير رمز PIN',
    removePin: 'إزالة رمز PIN',
    lockNow: 'اقفل الآن',
    locked: 'مقفل',
    colors: {
      red: 'أحمر',
      orange: 'برتقالي',
      green: 'أخضر',
      teal: 'فيروزي',
      blue: 'أزرق',
      violet: 'بنفسجي',
      pink: 'وردي',
      gray: 'رمادي',
    },
  },
  lock: {
    title: 'JustNotes مقفل',
    description: 'اكتب رمز PIN لفتح ملاحظاتك.',
    pin: 'رمز PIN',
    unlock: 'فتح القفل',
    wrong: 'رمز PIN غير صحيح.',
    waiting: (seconds) => `محاولات كثيرة. انتظر ${seconds} ث.`,
    biometric: {
      use: 'استخدم البصمة',
      reason: 'فتح قفل JustNotes',
      cancel: 'استخدم رمز PIN',
    },
  },
  folderLock: {
    unlockTitle: (name) => `${name} مقفل`,
    unlockDescription: 'اكتب رمز PIN لهذا المجلد للمتابعة.',
    pin: 'رمز PIN',
    unlock: 'فتح القفل',
    cancel: 'إلغاء',
    wrong: 'رمز PIN غير صحيح.',
    waiting: (seconds) => `محاولات كثيرة. انتظر ${seconds} ث.`,
    setTitle: (name) => `تعيين رمز PIN لـ ${name}`,
    changeTitle: (name) => `تغيير رمز PIN لـ ${name}`,
    removeTitle: (name) => `إزالة رمز PIN من ${name}`,
    current: 'رمز PIN الحالي',
    new: 'رمز PIN الجديد',
    confirm: 'أعد كتابة رمز PIN',
    hint: 'من 4 إلى 8 أرقام.',
    save: 'حفظ',
    confirmRemove: 'إزالة',
    errors: {
      invalid: 'يجب أن يتكون رمز PIN من 4 إلى 8 أرقام.',
      mismatch: 'رمزا PIN غير متطابقين.',
      wrong: 'هذا ليس رمز PIN الحالي.',
      waiting: (seconds) => `محاولات كثيرة. انتظر ${seconds} ث.`,
    },
    notice:
      'يخفي رمز PIN ملاحظات هذا المجلد حتى تكتبه، لكنه لا يشفّرها. لا توجد حاليًا طريقة لاستعادته إذا نسيته، وهو يعمل على هذا الجهاز فقط.',
    biometric: {
      use: 'استخدم البصمة',
      reason: 'فتح هذا المجلد',
      cancel: 'استخدم رمز PIN',
    },
  },
  colorPicker: {
    label: 'منتقي الألوان',
    area: 'التشبع والسطوع',
    areaValue: (s, v) => `التشبع ${s}%، السطوع ${v}%`,
    hue: 'درجة اللون',
    hueValue: (d) => `${d} درجة`,
    hex: 'اللون بالنظام السداسي عشري',
    invalidHex: 'اكتب لونًا مثل #c580bb',
    recent: 'الألوان الأخيرة',
    eyedropper: 'التقاط لون من الشاشة',
  },
  search: {
    label: 'البحث في الملاحظات',
    placeholder: 'بحث',
    clear: 'مسح البحث',
    results: 'نتائج البحث',
    noResults: 'لم يتم العثور على ملاحظات',
  },
  trash: {
    title: 'سلة المحذوفات',
    hint: 'تبقى الملاحظات المحذوفة هنا 30 يومًا ويمكنك استعادتها مع صورها.',
    empty: 'سلة المحذوفات فارغة',
    untitled: 'بدون عنوان',
    lockedNote: 'ملاحظة في مجلد مقفل',
    deletedOn: (date) => `حُذفت في ${date}`,
    expires: (when) => `سيُحذف نهائيًا ${when}`,
    restore: 'استعادة',
    close: 'إغلاق',
    deleteForever: 'حذف نهائي',
    deleteForeverTitle: 'حذف هذه الملاحظة نهائيًا؟',
    deleteForeverMessage: 'ستُحذف الملاحظة وصورها نهائيًا. لا يمكن التراجع عن ذلك.',
    emptyTrash: 'إفراغ سلة المحذوفات',
    emptyTrashTitle: 'إفراغ سلة المحذوفات؟',
    emptyTrashMessage:
      'ستُحذف جميع الملاحظات في سلة المحذوفات مع صورها نهائيًا. لا يمكن التراجع عن ذلك.',
    cancel: 'إلغاء',
  },
  profile: {
    open: 'الملف الشخصي والحساب',
    menu: 'قائمة الملف الشخصي',
    settings: 'الإعدادات',
    syncNow: 'المزامنة الآن',
    trash: 'سلة المحذوفات',
  },
  settings: {
    open: 'الإعدادات',
    title: 'الإعدادات',
    close: 'إغلاق',
    back: 'العودة إلى الإعدادات',
    sections: {
      appearance: 'المظهر',
      notes: 'الملاحظات',
      accessibility: 'إمكانية الوصول',
      account: 'الحساب',
      security: 'الأمان',
      language: 'اللغة',
      shortcuts: 'اختصارات لوحة المفاتيح',
      about: 'حول التطبيق',
    },
    appearance: {
      themeTitle: 'السمة',
      themeDescription: 'اختر ألوان التطبيق.',
      themes: {
        system: { name: 'مثل الجهاز', description: 'يتبدّل تلقائيًا بين الفاتح والداكن.' },
        light: { name: 'فاتح', description: 'خلفية فاتحة دائمًا.' },
        dark: { name: 'داكن', description: 'خلفية داكنة دائمًا.' },
      },
      textSizeTitle: 'حجم النص',
      textSizeDescription: 'حجم الحروف عند كتابة ملاحظاتك.',
      textSizes: { small: 'صغير', normal: 'عادي', large: 'كبير' },
      accentTitle: 'لون التمييز',
      accentDescription: 'لون الأزرار وما هو محدد.',
      accents: {
        red: 'أحمر',
        orange: 'برتقالي',
        green: 'أخضر',
        teal: 'فيروزي',
        blue: 'أزرق',
        violet: 'بنفسجي',
        pink: 'وردي',
      },
      editorFontTitle: 'خط المحرر',
      editorFontDescription: 'نوع الخط لملاحظاتك.',
      editorFonts: { sans: 'بدون زخارف', serif: 'بزخارف', mono: 'أحادي المسافة' },
      editorWidthTitle: 'عرض النص',
      editorWidthDescription: 'عرض العمود الذي تكتب فيه.',
      editorWidths: { narrow: 'ضيق', medium: 'متوسط', wide: 'عريض' },
    },
    notes: {
      sortTitle: 'ترتيب الملاحظات',
      sortDescription: 'طريقة ترتيب القائمة.',
      sorts: {
        edited: { name: 'آخر تعديل', description: 'الأحدث تعديلًا أولًا.' },
        created: { name: 'تاريخ الإنشاء', description: 'الأحدث إنشاءً أولًا.' },
        title: {
          name: 'العنوان (أ–ي)',
          description: 'بالترتيب الأبجدي، والملاحظات بلا عنوان في النهاية.',
        },
      },
      viewTitle: 'شكل القائمة',
      viewDescription: 'ما تعرضه كل ملاحظة في القائمة.',
      views: {
        title: { name: 'العنوان فقط', description: 'سطر واحد لكل ملاحظة.' },
        preview: { name: 'العنوان والتاريخ ومعاينة', description: 'يعرض وقت الكتابة وبداية النص.' },
      },
    },
    accessibility: {
      sizeTitle: 'حجم الواجهة',
      sizeDescription: 'يكبّر أو يصغّر الأزرار والقوائم والنصوص في التطبيق كله.',
      sizes: {
        compact: { name: 'مضغوط', description: 'محتوى أكثر على الشاشة.' },
        normal: { name: 'قياسي', description: 'الحجم المعتاد.' },
        large: { name: 'كبير', description: 'كل شيء أكبر قليلًا.' },
        xlarge: { name: 'كبير جدًا', description: 'الأكبر، لقراءة مريحة.' },
      },
      motionTitle: 'الحركة',
      motionDescription: 'حركات التطبيق وانتقالاته.',
      motions: {
        system: { name: 'مثل الجهاز', description: 'يتبع إعداد تقليل الحركة في النظام.' },
        reduced: { name: 'مخفّضة', description: 'بلا انتقالات أو حركة.' },
        full: { name: 'كاملة', description: 'دائمًا مع الحركة.' },
      },
    },
    security: {
      title: 'القفل برمز PIN',
      description: 'يطلب رمز PIN في كل مرة يُفتح فيها التطبيق.',
      statusOff: 'التطبيق غير مقفل.',
      statusOn: 'يطلب التطبيق رمز PIN عند فتحه.',
      set: 'تعيين رمز PIN',
      change: 'تغيير رمز PIN',
      remove: 'إزالة رمز PIN',
      current: 'رمز PIN الحالي',
      new: 'رمز PIN الجديد',
      confirm: 'أعد كتابة رمز PIN',
      hint: 'من 4 إلى 8 أرقام.',
      save: 'حفظ',
      cancel: 'إلغاء',
      confirmRemove: 'إزالة',
      errors: {
        invalid: 'يجب أن يتكون رمز PIN من 4 إلى 8 أرقام.',
        mismatch: 'رمزا PIN غير متطابقين.',
        wrong: 'هذا ليس رمز PIN الحالي.',
        waiting: (seconds) => `محاولات كثيرة. انتظر ${seconds} ث.`,
      },
      notice:
        'يخفي رمز PIN ملاحظاتك عند فتح التطبيق لكنه لا يشفّرها. حاليًا لا توجد طريقة لاستعادته إذا نسيته.',
      biometric: {
        setting: 'الفتح بالبصمة',
        hint: 'تُعرض البصمة أولًا. ويظل رمز PIN متاحًا دائمًا إذا لم تعمل.',
        failed: 'لم تتطابق البصمة، لذا لم يتم تفعيلها.',
        reason: 'أكّد بصمتك لتفعيلها',
        cancel: 'إلغاء',
      },
    },
    account: {
      title: 'الحساب',
      description: 'سجّل الدخول لمزامنة ملاحظاتك بين أجهزتك.',
      offlineNotice:
        'لا تحتاج إلى حساب لاستخدام التطبيق: كل شيء يعمل بدون إنترنت. الحساب سيُستخدم للمزامنة فقط.',
      signedInAs: (email) => `تم تسجيل الدخول باسم ${email}`,
      signedInNotice:
        'تُحفظ ملاحظاتك أولًا على هذا الجهاز وتعمل بدون إنترنت. ومع حسابك تتم مزامنتها مع أجهزتك الأخرى.',
      signOut: 'تسجيل الخروج',
      deviceName: 'اسم هذا الجهاز',
      deviceNameHint: 'يظهر إذا حدث تعارض في ملاحظة بين الأجهزة.',
      deviceNameSave: 'حفظ الاسم',
      sync: {
        title: 'المزامنة',
        syncNow: 'زامن الآن',
        status: {
          idle: 'كل شيء محدّث',
          syncing: 'جارٍ المزامنة…',
          offline: 'لا يوجد اتصال. ستتم المزامنة تلقائيًا عند عودته.',
          auth: 'جلستك لم تعد صالحة. سجّل الخروج ثم سجّل الدخول من جديد.',
          error: 'تعذّرت المزامنة. ستُعاد المحاولة تلقائيًا.',
        },
        lastSync: (time) => `آخر مزامنة: ${time}`,
        held: (count) => `ملاحظات أو مجلدات بها تعارض: ${count}`,
        heldHint:
          'تم تعديلها على جهازين. يتم الاحتفاظ بالنسختين ولا يضيع شيء؛ ستتوفر إمكانية حل التعارض في إصدار لاحق.',
        choose: {
          title: 'يحتوي هذا الجهاز على ملاحظات من حساب آخر',
          description: (email) =>
            `هل تريد رفع ملاحظات هذا الجهاز إلى ${email}؟ إن لم تفعل، تبقى هنا فقط وتتوقف المزامنة مؤقتًا.`,
          accept: 'ارفع الملاحظات إلى هذا الحساب',
          decline: 'لا ترفعها',
        },
        declinedHint: (email) =>
          `المزامنة متوقفة مؤقتًا: لا يتم رفع ملاحظات هذا الجهاز إلى ${email}.`,
      },
      modes: {
        signIn: 'تسجيل الدخول',
        signUp: 'إنشاء حساب',
        confirm: 'أكّد بريدك الإلكتروني',
        forgot: 'استعادة كلمة المرور',
        reset: 'كلمة مرور جديدة',
      },
      email: 'البريد الإلكتروني',
      password: 'كلمة المرور',
      newPassword: 'كلمة المرور الجديدة',
      showPassword: 'إظهار كلمة المرور',
      hidePassword: 'إخفاء كلمة المرور',
      passwordHint: '8 أحرف على الأقل.',
      code: 'الرمز',
      codeHint: (email) => `أرسلنا رمزًا إلى ${email}.`,
      signIn: 'تسجيل الدخول',
      signUp: 'إنشاء حساب',
      confirm: 'تأكيد',
      sendCode: 'إرسال الرمز',
      changePassword: 'تغيير كلمة المرور',
      resend: 'إعادة إرسال الرمز',
      resent: 'أرسلنا لك رمزًا جديدًا.',
      goToSignUp: 'إنشاء حساب',
      goToSignIn: 'لدي حساب بالفعل',
      forgot: 'هل نسيت كلمة المرور؟',
      back: 'رجوع',
      errors: {
        'invalid-email': 'اكتب بريدًا إلكترونيًا صالحًا.',
        'weak-password': 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
        'invalid-credentials': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        'email-not-confirmed': 'أكّد بريدك الإلكتروني أولًا.',
        'user-exists': 'هذا البريد الإلكتروني لديه حساب بالفعل.',
        'invalid-code': 'الرمز غير صالح أو انتهت صلاحيته.',
        'rate-limited': 'محاولات كثيرة. انتظر قليلًا.',
        offline: 'لا يوجد اتصال. يستمر التطبيق في العمل، لكن الحساب يحتاج إلى الإنترنت.',
        unknown: 'حدث خطأ ما. حاول مرة أخرى.',
      },
    },
    language: {
      title: 'اللغة',
      description: 'لغة التطبيق بالكامل.',
      system: 'مثل الجهاز',
    },
    about: {
      name: 'JustNotes',
      version: 'الإصدار',
      description: 'ملاحظات بسيطة تعمل دون اتصال بالإنترنت، على الكمبيوتر وعلى الهاتف.',
      offlineTitle: 'دون اتصال',
      offline: 'يمكنك فتح ملاحظاتك وكتابتها والبحث فيها وتنظيمها دون إنترنت.',
      syncTitle: 'المزامنة',
      sync: 'لا توجد حسابات بعد: تُحفظ ملاحظاتك على هذا الجهاز فقط.',
    },
    shortcuts: {
      title: 'اختصارات لوحة المفاتيح',
      description: 'تركيبات مفاتيح لتنسيق ملاحظاتك. يمكنك تغيير كل واحد منها إلى ما تفضّله.',
      names: { ...editorToolbar.actions, link: editorToolbar.link.button },
      change: 'تغيير',
      recording: 'اضغط المفاتيح الجديدة…',
      restore: 'استعادة',
      restoreAll: 'استعادة الكل',
      errors: {
        needsModifier: 'استخدم Ctrl أو Alt مع مفتاح آخر حتى لا يُكتب شيء في الملاحظة.',
        reserved: 'هذا التركيب مخصص للنسخ أو اللصق أو التراجع ولا يمكن استخدامه.',
        conflict: (otherName) => `هذا التركيب مستخدم بالفعل لـ «${otherName}».`,
      },
    },
  },
  conflicts: {
    banner: (count) => `عناصر بها تعارض: ${count}. يتم الاحتفاظ بالنسختين.`,
    editorNotice:
      'تم تعديل هذه الملاحظة على جهاز آخر في الوقت نفسه. يتم الاحتفاظ بالنسختين ولا يضيع شيء؛ ستتوفر إمكانية مقارنتهما في إصدار لاحق.',
    resolve: 'حلّ',
    dialog: {
      noteTitle: 'حل تعارض الملاحظة',
      folderTitle: 'حل تعارض المجلد',
      noteIntro:
        'تم تعديل هذه الملاحظة على جهازين. قارن بين النسختين واختر ما تفعله؛ لن يُحذف شيء حتى تقرر.',
      folderIntro: 'تم تعديل هذا المجلد على جهازين. قارن بين النسختين واختر أيهما تحتفظ به.',
      mine: 'هذه النسخة (هذا الجهاز)',
      theirs: (device) => `النسخة الأخرى (${device})`,
      unknownDevice: 'جهاز آخر',
      edited: (when) => `آخر تعديل: ${when}`,
      untitled: 'بلا عنوان',
      noText: 'لا يوجد نص',
      unnamedFolder: 'مجلد بلا اسم',
      deleted: 'محذوفة',
      keepMine: 'الاحتفاظ بهذه',
      keepMineHint: 'تنتقل هذه النسخة إلى الحساب وتُهمل الأخرى.',
      keepTheirs: 'الاحتفاظ بالأخرى',
      keepTheirsHint: 'يتم استبدال هذه النسخة بالأخرى.',
      keepBoth: 'الاحتفاظ بالاثنتين',
      keepBothHint: 'تُحفظ النسخة الأخرى كملاحظة جديدة وتبقى هذه كما هي.',
      copyTitle: (title) => `${title} (نسخة)`,
      editHint:
        'يمكنك تحديد النص ونسخه من أي من النسختين. لتعديل نسختك، أغلق هذه النافذة وغيّرها في الملاحظة ثم اضغط «حلّ» من جديد.',
      close: 'إغلاق',
    },
  },
  noteList: {
    conflict: 'يوجد تعارض',
    untitled: 'بلا عنوان',
    options: 'خيارات الملاحظة',
    moreOptions: 'المزيد من خيارات الملاحظة',
    moveToFolder: 'نقل إلى مجلد',
    noFolder: 'بلا مجلد',
    unnamedFolder: 'مجلد بلا اسم',
    deleteNote: 'حذف الملاحظة',
  },
  folderDialogs: {
    nameField: 'الاسم',
    emptyName: 'اكتب اسمًا للمجلد.',
    notFound: 'هذا المجلد لم يعد موجودًا.',
    createTitle: 'إنشاء مجلد',
    create: 'إنشاء',
    renameTitle: 'إعادة تسمية المجلد',
    save: 'حفظ',
    deleteTitle: 'حذف هذا المجلد؟',
    deleteConfirm: 'حذف',
    deleteMessage: folderDeleteMessage,
  },
}
