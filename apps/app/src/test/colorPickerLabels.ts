import type { ColorPickerLabels } from '../features/colors/ColorPicker'

// Labels for tests.
export const colorPickerLabels: ColorPickerLabels = {
  label: 'Color picker',
  area: 'Saturation and brightness',
  areaValue: (saturation, brightness) => `Saturation ${saturation}%, brightness ${brightness}%`,
  hue: 'Hue',
  hueValue: (degrees) => `${degrees} degrees`,
  hex: 'Hex color',
  invalidHex: 'Type a color like #c580bb',
  recent: 'Recent colors',
  eyedropper: 'Pick a color from the screen',
}
