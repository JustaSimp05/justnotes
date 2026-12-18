import { parseChangelog } from './changelog'
import type { ReleaseNotes } from './changelog'
import { compareVersions, isVersion } from './semver'

// Where the releases of the app are published.
export const RELEASES_API =
  'https://api.github.com/repos/JustaSimp05/justnotes/releases?per_page=20'

export type ReleaseAsset = { name: string; url: string; size: number }

// A published version of the app that can be installed.
export type AppRelease = {
  version: string
  publishedAt: string | null
  // The page of the release on the web.
  pageUrl: string
  notes: ReleaseNotes
  assets: ReleaseAsset[]
}

type RawAsset = { name?: unknown; browser_download_url?: unknown; size?: unknown }
type RawRelease = {
  tag_name?: unknown
  draft?: unknown
  body?: unknown
  html_url?: unknown
  published_at?: unknown
  assets?: unknown
}

function toRelease(raw: RawRelease): AppRelease | null {
  if (raw.draft === true || typeof raw.tag_name !== 'string') return null
  const version = raw.tag_name.replace(/^v/, '')
  if (!isVersion(version)) return null
  const body = typeof raw.body === 'string' ? raw.body : ''
  // The text of a release is the section of the changelog without its heading, so it is read
  // as if it had one.
  const parsed = parseChangelog(`## [${version}]\n\n${body}`)[0]
  const assets = Array.isArray(raw.assets) ? (raw.assets as RawAsset[]) : []
  return {
    version,
    publishedAt: typeof raw.published_at === 'string' ? raw.published_at : null,
    pageUrl: typeof raw.html_url === 'string' ? raw.html_url : '',
    notes: parsed ?? { version, date: null, groups: [] },
    assets: assets.flatMap((asset) =>
      typeof asset.name === 'string' && typeof asset.browser_download_url === 'string'
        ? [
            {
              name: asset.name,
              url: asset.browser_download_url,
              size: typeof asset.size === 'number' ? asset.size : 0,
            },
          ]
        : [],
    ),
  }
}

// The newest published version in what the server answered (all of ours are pre-releases, so the
// "latest" endpoint of GitHub, which skips them, is not used). Null when there is none.
export function newestRelease(json: unknown): AppRelease | null {
  if (!Array.isArray(json)) return null
  let newest: AppRelease | null = null
  for (const raw of json as RawRelease[]) {
    const release = typeof raw === 'object' && raw !== null ? toRelease(raw) : null
    if (
      release !== null &&
      (newest === null || compareVersions(release.version, newest.version) > 0)
    )
      newest = release
  }
  return newest
}

export type UpdateCheck =
  | { status: 'available'; release: AppRelease }
  | { status: 'current' }
  // No connection, or the server did not answer well. The app goes on as it is.
  | { status: 'unavailable' }

// Asks whether there is a version newer than the one that runs. It never throws: without internet
// the answer is 'unavailable' and nothing else happens.
export async function checkForUpdate(
  currentVersion: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<UpdateCheck> {
  try {
    const response = await fetcher(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal,
    })
    if (!response.ok) return { status: 'unavailable' }
    const release = newestRelease(await response.json())
    if (release === null) return { status: 'unavailable' }
    return compareVersions(release.version, currentVersion) > 0
      ? { status: 'available', release }
      : { status: 'current' }
  } catch {
    return { status: 'unavailable' }
  }
}
