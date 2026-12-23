// The texts of the schedules section. They come from the app (see i18n), not from the components.

export type ScheduleGuideStep = { title: string; text: string }

// The texts of the subjects of a schedule: the button, the form, the details and the messages.
export type SubjectLabels = {
  add: string
  // What can be done with a subject that is pressed.
  viewNotes: string
  viewDetails: string
  addTitle: string
  editTitle: string
  name: string
  days: string
  kind: string
  kinds: { class: string; lab: string }
  modality: string
  start: string
  end: string
  timeHint: string
  room: string
  teacher: string
  color: string
  // The name of the n-th color of the choice, for screen readers.
  colorOption: (n: number) => string
  save: string
  cancel: string
  close: string
  edit: string
  delete: string
  // The titles of the data in the window that shows a subject.
  detail: {
    days: string
    time: string
    kind: string
    modality: string
    room: string
    teacher: string
  }
  deleteTitle: string
  deleteMessage: string
  deleteConfirm: string
  errors: {
    emptyName: string
    noDays: string
    incompleteTime: string
    badTime: string
    notFound: string
    // Said when the subject was not saved because it clashes; the lines that follow say with what.
    clash: string
    // One line: the subject it clashes with, the days and the hours.
    clashLine: (name: string, days: string, time: string) => string
  }
}

export type SchedulesLabels = {
  // The name of the section: the button of the rail, and the title of its list.
  section: string
  newSchedule: string
  emptyList: string
  // The menu of a schedule of the list, and the button that opens it.
  options: string
  moreOptions: string
  rename: string
  delete: string
  // Marking the schedule that is being taken now, and what its row says.
  markCurrent: string
  unmarkCurrent: string
  current: string
  // What the main area says when the section is open and no schedule is.
  pickOne: string
  // The guide shown while there are no schedules.
  guide: {
    title: string
    intro: string
    stepOne: ScheduleGuideStep
    stepTwo: ScheduleGuideStep
    stepThree: ScheduleGuideStep
    create: string
  }
  // The windows to create, rename and delete a schedule.
  dialogs: {
    createTitle: string
    renameTitle: string
    nameField: string
    create: string
    save: string
    emptyName: string
    notFound: string
    deleteTitle: string
    deleteMessage: string
    deleteConfirm: string
  }
  // Shown in a schedule that has no subjects yet.
  noSubjects: string
  modalities: { inPerson: string; virtual: string }
  subject: SubjectLabels
  // The weekly calendar. The days and the hours are written by the language of the app.
  calendar: {
    // The name of the calendar of a schedule, for screen readers.
    label: (name: string) => string
    // The row of the subjects that have no hours.
    noTime: string
  }
}
