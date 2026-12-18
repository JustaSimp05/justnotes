import { Capacitor, registerPlugin } from '@capacitor/core'
import { openLink } from '../editor/openLink'
import type { AppRelease } from './release'

// How far the download of an update is, from 0 to 100. Null when the size is not known.
export type ReportProgress = (percent: number | null) => void

// Gets the newer version and puts it in place. It throws when it could not.
export type Installer = (release: AppRelease, report: ReportProgress) => Promise<void>

// The user has not allowed the app to install apps yet. Android opened the screen to do it.
export class NeedsInstallPermission extends Error {
  constructor() {
    super('The app is not allowed to install apps yet')
    this.name = 'NeedsInstallPermission'
  }
}

// The code of the phone that downloads the new version and opens the installer of Android (see
// AppUpdaterPlugin.java).
type AppUpdaterPlugin = {
  downloadAndInstall(options: { url: string }): Promise<void>
  addListener(
    event: 'progress',
    listener: (progress: { percent: number }) => void,
  ): Promise<{ remove: () => Promise<void> }>
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater')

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

// The phone downloads the APK of the release and opens the installer of Android, where the user
// taps Install. Android only installs it if it is signed with the same key as the app, so the notes
// and everything else stay as they are.
export const installOnAndroid: Installer = async (release, report) => {
  const apk = release.assets.find((asset) => asset.name.endsWith('.apk'))
  if (apk === undefined) throw new Error('The APK of this release is not published yet')
  report(null)
  const listener = await AppUpdater.addListener('progress', (progress) => report(progress.percent))
  try {
    await AppUpdater.downloadAndInstall({ url: apk.url })
  } catch (error) {
    if ((error as { code?: string }).code === 'NEEDS_PERMISSION') throw new NeedsInstallPermission()
    throw error
  } finally {
    await listener.remove()
  }
}

// Where the app cannot update itself (the web), the page of the release is opened, with what is
// needed to get the new version.
export const openReleasePage: Installer = async (release) => {
  if (!openLink(release.pageUrl)) throw new Error('Could not open the page of the release')
}

export const installForThisDevice: Installer = (release, report) =>
  (isDesktopApp() ? installOnDesktop : isAndroidApp() ? installOnAndroid : openReleasePage)(
    release,
    report,
  )
