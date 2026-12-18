// Versions like 0.9.0 or 0.9.0-alpha.2, compared the way semver says: the numbers first, and a
// version with a pre-release part comes before the same one without it.

type Parsed = { numbers: [number, number, number]; pre: string[] }

function parse(version: string): Parsed | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(version.trim())
  if (match === null) return null
  return {
    numbers: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] === undefined ? [] : match[4].split('.'),
  }
}

export function isVersion(text: string): boolean {
  return parse(text) !== null
}

// Negative when a is older than b, positive when it is newer, 0 when they are the same. Text that
// is not a version counts as older than any version.
export function compareVersions(a: string, b: string): number {
  const left = parse(a)
  const right = parse(b)
  if (left === null || right === null) {
    return left === null && right === null ? 0 : left === null ? -1 : 1
  }
  for (let i = 0; i < 3; i += 1) {
    if (left.numbers[i] !== right.numbers[i]) return left.numbers[i] - right.numbers[i]
  }
  if (left.pre.length === 0 || right.pre.length === 0) return right.pre.length - left.pre.length
  const length = Math.max(left.pre.length, right.pre.length)
  for (let i = 0; i < length; i += 1) {
    const x = left.pre[i]
    const y = right.pre[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (x === y) continue
    const xNumber = /^\d+$/.test(x)
    const yNumber = /^\d+$/.test(y)
    if (xNumber && yNumber) return Number(x) - Number(y)
    if (xNumber) return -1
    if (yNumber) return 1
    return x < y ? -1 : 1
  }
  return 0
}
