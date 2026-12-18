import { APP_VERSION } from '../../appVersion'
import { hiddenFolderIds } from '../lock/folderLocked'
import type { FolderLockSnapshot } from '../lock/folderLockStore'
import { backupFileName, packBackup, unpackBackup } from './format'
import { planMerge } from './merge'
import type { ImportSummary } from './merge'
import { readAllFolders, readBackupData, readLocalState, writeMerge } from './storage'
import type { MakeBlob } from './storage'
import type { BackupInfo } from './types'

export type ExportResult = {
  fileName: string
  bytes: Uint8Array
  counts: { notes: number; folders: number; tags: number; images: number }
  // What stayed out because it is in a locked folder.
  leftOut: { folders: number; notes: number }
}

// A copy of the notes of the device. What is in a locked folder (one with a PIN that was not
// given since the app opened) is not put in the file, and the result says how much was left out,
// so the user can unlock the folder and do it again.
export async function exportBackup(
  hiddenFolderIds: ReadonlySet<string>,
  { now = Date.now(), appVersion = APP_VERSION }: { now?: number; appVersion?: string } = {},
): Promise<ExportResult> {
  const { data, leftOut } = await readBackupData(hiddenFolderIds)
  return {
    fileName: backupFileName(now),
    bytes: packBackup(data, { now, appVersion }),
    counts: {
      notes: data.notes.length,
      folders: data.folders.length,
      tags: data.tags.length,
      images: data.images.length,
    },
    leftOut,
  }
}

// The same, taking the locks as the app has them now.
export async function exportBackupForLocks(
  locks: FolderLockSnapshot,
  options: { now?: number; appVersion?: string } = {},
): Promise<ExportResult> {
  return exportBackup(hiddenFolderIds(await readAllFolders(), locks), options)
}

// What importing a file would do, without doing it. The user sees this before anything changes.
export async function previewBackup(bytes: Uint8Array): Promise<ImportResult> {
  const { data, info } = unpackBackup(bytes)
  return { info, summary: planMerge(await readLocalState(data), data).summary }
}

export type ImportResult = { info: BackupInfo; summary: ImportSummary }

// Puts a backup together with the notes of the device. It throws a BackupError when the file
// cannot be trusted, and then nothing is changed. It never deletes anything (see merge.ts).
export async function importBackup(
  bytes: Uint8Array,
  { now = Date.now(), makeBlob }: { now?: number; makeBlob?: MakeBlob } = {},
): Promise<ImportResult> {
  const { data, info } = unpackBackup(bytes)
  const plan = planMerge(await readLocalState(data), data)
  await writeMerge(plan, now, makeBlob)
  return { info, summary: plan.summary }
}
