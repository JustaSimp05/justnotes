import { Capacitor, registerPlugin } from '@capacitor/core'
import { buildPrintDocument } from './printPage'
import type { PrintOptions } from './printPage'

// Printing on the phone. The WebView of the app cannot open the print window, so the page goes to
// the code of the phone (PrintPagePlugin.java), which prints it with the print service of Android,
// where it can be saved as a PDF. The page goes in pieces because it carries the pictures inside.

export type PrintPagePlugin = {
  begin(): Promise<void>
  append(options: { data: string }): Promise<void>
  print(options: { title: string }): Promise<void>
}

// Characters per piece. Small enough for the bridge, big enough to not make hundreds of calls.
const PIECE_CHARS = 512 * 1024

export function createAndroidPrint(plugin: PrintPagePlugin) {
  return async (html: string, options: PrintOptions): Promise<void> => {
    const page = buildPrintDocument(html, options)
    await plugin.begin()
    for (let at = 0; at < page.length; at += PIECE_CHARS) {
      await plugin.append({ data: page.slice(at, at + PIECE_CHARS) })
    }
    await plugin.print({ title: options.title })
  }
}

export function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export function androidPrint() {
  return createAndroidPrint(registerPlugin<PrintPagePlugin>('PrintPage'))
}
