// Tells the addresses of YouTube videos from any other link.

export type YouTubeVideo = {
  id: string
  // The second where the link says to start.
  start: number
  // A Short is a tall video.
  vertical: boolean
}

const HOSTS = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com']
const ID = /^[\w-]{11}$/

// "90", "90s", "1m30s" or "1h2m3s".
function seconds(value: string | null): number {
  const parts = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(value ?? '')
  if (!parts) return 0
  const [, hours = '0', minutes = '0', rest = '0'] = parts
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(rest)
}

export function parseYouTube(address: string): YouTubeVideo | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(address) ? address : `https://${address}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const [first, second] = url.pathname.split('/').filter(Boolean)
  let id: string | null | undefined
  if (host === 'youtu.be') id = first
  else if (!HOSTS.includes(host)) return null
  else if (first === 'watch') id = url.searchParams.get('v')
  else if (first === 'shorts' || first === 'embed' || first === 'live') id = second
  if (!id || !ID.test(id)) return null
  return {
    id,
    start: seconds(url.searchParams.get('t') ?? url.searchParams.get('start')),
    vertical: first === 'shorts',
  }
}

export function watchUrl({ id, start }: YouTubeVideo): string {
  return `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`
}

export function embedUrl({ id, start }: YouTubeVideo): string {
  // The "nocookie" address sets no cookies until the video is played.
  const query = new URLSearchParams({ autoplay: '1', playsinline: '1', rel: '0' })
  if (start) query.set('start', String(start))
  return `https://www.youtube-nocookie.com/embed/${id}?${query}`
}

export function thumbnailUrl({ id }: YouTubeVideo): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
}
