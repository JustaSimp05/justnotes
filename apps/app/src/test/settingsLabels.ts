import { toolbarLabels } from './toolbarLabels'
import type { SettingsLabels } from '../features/settings/SettingsWindow'

// Labels for tests.
export const settingsLabels: SettingsLabels = {
  open: 'Settings',
  title: 'Settings',
  close: 'Close',
  back: 'Back to settings',
  sections: { appearance: 'Appearance', shortcuts: 'Keyboard shortcuts' },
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
  },
  shortcuts: {
    title: 'Keyboard shortcuts',
    description: 'Key combinations for the formatting.',
    names: { ...toolbarLabels.actions, link: 'Link' },
  },
}
