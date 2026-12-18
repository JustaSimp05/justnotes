// The file the updater of the desktop app reads to know whether there is a newer version, what it
// brings and where to get the installer (with the signature the app checks before installing).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function buildManifest({ version, notes, pubDate, installerUrl, signature }) {
  return {
    version,
    notes,
    pub_date: pubDate,
    platforms: {
      'windows-x86_64': { signature: signature.trim(), url: installerUrl },
    },
  }
}

// Run by the workflow: reads the installer and its signature from the folder of the build and
// writes latest.json. Arguments: folder, tag, repository, notes file, output file.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, tag, repository, notesFile, output] = process.argv.slice(2)
  const installer = readdirSync(folder).find((name) => name.endsWith('-setup.exe'))
  if (installer === undefined) throw new Error(`No installer in ${folder}`)
  const manifest = buildManifest({
    version: tag.replace(/^v/, ''),
    notes: readFileSync(notesFile, 'utf8'),
    pubDate: new Date().toISOString(),
    installerUrl: `https://github.com/${repository}/releases/download/${tag}/${installer}`,
    signature: readFileSync(`${folder}/${installer}.sig`, 'utf8'),
  })
  writeFileSync(output, JSON.stringify(manifest, null, 2))
  console.log(installer)
}
