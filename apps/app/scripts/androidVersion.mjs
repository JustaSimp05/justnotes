// The version of the Android app, worked out from the version of package.json. Android decides
// whether a build can update another one by its number (versionCode), which must go up with every
// release: 0.9.0-alpha.1 -> 90001, 0.9.0-beta.2 -> 90035, 0.9.0 -> 90099, 0.9.1-alpha.1 -> 90101.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Where each stage of a pre-release starts inside the last two digits.
const STAGE_START = { alpha: 0, beta: 33, rc: 66 }
const STAGE_SIZE = 32

export function androidVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([a-z]+)\.(\d+))?$/.exec(version)
  if (match === null) throw new Error(`Not a version the Android build understands: ${version}`)
  const [major, minor, patch] = [match[1], match[2], match[3]].map(Number)
  if (minor > 99 || patch > 99 || major > 200) throw new Error(`Version out of range: ${version}`)
  let last = 99
  if (match[4] !== undefined) {
    const start = STAGE_START[match[4]]
    if (start === undefined) throw new Error(`Unknown pre-release stage: ${match[4]}`)
    last = start + Math.min(Number(match[5]), STAGE_SIZE)
  }
  return { name: version, code: major * 1_000_000 + minor * 10_000 + patch * 100 + last }
}

// Run by the workflow: prints "name=..." and "code=..." for the version of package.json.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const { name, code } = androidVersion(version)
  console.log(`name=${name}`)
  console.log(`code=${code}`)
}
