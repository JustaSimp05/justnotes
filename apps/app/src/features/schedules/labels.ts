// The texts of the schedules section. They come from the app (see i18n), not from the components.

export type ScheduleGuideStep = { title: string; text: string }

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
  // The weekly calendar. The days and the hours are written by the language of the app.
  calendar: {
    // The name of the calendar of a schedule, for screen readers.
    label: (name: string) => string
    // The row of the subjects that have no hours.
    noTime: string
  }
}
