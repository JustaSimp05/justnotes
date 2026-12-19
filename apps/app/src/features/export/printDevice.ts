import { androidPrint, isAndroidApp } from './printAndroid'
import { printHtml } from './printPage'
import type { PrintOptions } from './printPage'

// Prints a page the way this device does: the print service of Android on the phone, the print
// window of the browser or the desktop app elsewhere.
export function printOnThisDevice(html: string, options: PrintOptions): Promise<void> {
  return isAndroidApp() ? androidPrint()(html, options) : printHtml(html, options)
}
