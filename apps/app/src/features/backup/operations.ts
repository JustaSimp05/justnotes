import { APP_VERSION } from '../../appVersion'
import { backupFileName, packBackup, unpackBackup } from './format'
import { planMerge } from './merge'
import type { ImportSummary } from './merge'
import { readBackupData, readLocalState, writeMerge } from './storage'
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

export type ImportResult = { info: BackupInfo; summary: ImportSummary }

// Puts a backup together with the notes of the device. It throws a BackupError when the file
// cannot be trusted, and then nothing is changed. It never deletes anything (see merge.ts).
export async function importBackup(
  bytes: Uint8Array,
  { now = Date.now() }: { now?: number } = {},
): Promise<ImportResult> {
  const { data, info } = unpackBackup(bytes)
  const plan = planMerge(await readLocalState(data), data)
  await writeMerge(plan, now)
  return { info, summary: plan.summary }
}
