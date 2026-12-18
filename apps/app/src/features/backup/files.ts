// Saving and choosing the file of a backup. Here it is the web way, which also serves the desktop
// app; the phone has its own way (see the Android plugin) because its WebView cannot download.

// Saves the bytes as a file with that name. On the web that is a download.
export type SaveBackupFile = (fileName: string, bytes: Uint8Array) => Promise<void>

// Lets the user choose a backup and gives back its bytes, or null when they chose nothing.
export type PickBackupFile = () => Promise<Uint8Array | null>

export const saveBackupFileOnWeb: SaveBackupFile = async (fileName, bytes) => {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // The browser needs a moment to start the download before the address goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const pickBackupFileOnWeb: PickBackupFile = () =>
  new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.zip,application/zip'
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (file === undefined) {
        resolve(null)
        return
      }
      const reader = new FileReader()
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
      reader.onerror = () => reject(reader.error)
      reader.readAsArrayBuffer(file)
    })
    // Closing the chooser without a file is not reported everywhere; newer browsers say it.
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
