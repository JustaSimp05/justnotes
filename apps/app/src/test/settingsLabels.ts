import { toolbarLabels } from './toolbarLabels'
import type { SettingsLabels } from '../features/settings/SettingsWindow'

// Labels for tests.
export const settingsLabels: SettingsLabels = {
  open: 'Settings',
  title: 'Settings',
  close: 'Close',
  back: 'Back to settings',
  sections: {
    appearance: 'Appearance',
    language: 'Language',
    shortcuts: 'Keyboard shortcuts',
    about: 'About',
  },
  appearance: {
    themeTitle: 'Theme',
    themeDescription: 'Pick the colors of the app.',
    themes: {
      system: { name: 'Like the device', description: 'Follows light and dark.' },
      light: { name: 'Light', description: 'Always light.' },
      dark: { name: 'Dark', description: 'Always dark.' },
    },
    textSizeTitle: 'Text size',
    textSizeDescription: 'Size of the text in the editor.',
    textSizes: { small: 'Small', normal: 'Normal', large: 'Large' },
    accentTitle: 'Accent color',
    accentDescription: 'The color of the buttons and of what is selected.',
    accents: {
      red: 'Red',
      orange: 'Orange',
      green: 'Green',
      teal: 'Teal',
      blue: 'Blue',
      violet: 'Violet',
      pink: 'Pink',
    },
    editorFontTitle: 'Editor font',
    editorFontDescription: 'Typeface of the editor.',
    editorFonts: { sans: 'Sans-serif', serif: 'Serif', mono: 'Monospace' },
    editorWidthTitle: 'Text width',
    editorWidthDescription: 'Width of the column of the editor.',
    editorWidths: { narrow: 'Narrow', medium: 'Medium', wide: 'Wide' },
  },
  language: {
    title: 'Language',
    description: 'The language of the app.',
    system: 'Like the device',
  },
  about: {
    name: 'JustNotes',
    version: 'Version',
    description: 'Simple notes that work offline.',
    offlineTitle: 'Offline',
    offline: 'Everything works without internet.',
    syncTitle: 'Sync',
    sync: 'No accounts yet: notes stay on this device.',
  },
  shortcuts: {
    title: 'Keyboard shortcuts',
    description: 'Key combinations for the formatting.',
    names: { ...toolbarLabels.actions, link: 'Link' },
    change: 'Change',
    recording: 'Press the new keys…',
    restore: 'Restore',
    restoreAll: 'Restore all',
    errors: {
      needsModifier: 'Use Ctrl or Alt with another key.',
      reserved: 'That combination is reserved.',
      conflict: (otherName) => `Already used by ${otherName}.`,
    },
  },
}
