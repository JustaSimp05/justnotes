import { Capacitor } from '@capacitor/core'
import { openLink } from '../editor/openLink'
import type { AppRelease } from './release'

// How far the download of an update is, from 0 to 100. Null when the size is not known.
export type ReportProgress = (percent: number | null) => void

// Gets the newer version and puts it in place. It throws when it could not.
export type Installer = (release: AppRelease, report: ReportProgress) => Promise<void>

export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

// The app of the computer updates itself with the updater of Tauri: it downloads the installer,
// checks its signature, installs it and starts the app again. The notes are not touched: they
// live in the data of the app, which an update does not replace.
export const installOnDesktop: Installer = async (_release, report) => {
  const { check } = await import('@tauri-apps/plugin-updater')
  const { relaunch } = await import('@tauri-apps/plugin-process')
  const update = await check()
  if (update === null) throw new Error('There is no update to install')
  let total = 0
  let received = 0
  report(null)
  await update.downloadAndInstall((event) => {
    if (event.event === 'Started') total = event.data.contentLength ?? 0
    if (event.event === 'Progress') {
      received += event.data.chunkLength
      report(total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null)
    }
  })
  await relaunch()
}

// Where the app cannot update itself (the web, and the phone until it can), the page of the
// release is opened, with what is needed to get the new version.
export const openReleasePage: Installer = async (release) => {
  if (!openLink(release.pageUrl)) throw new Error('Could not open the page of the release')
}

export const installForThisDevice: Installer = (release, report) =>
  (isDesktopApp() ? installOnDesktop : openReleasePage)(release, report)
