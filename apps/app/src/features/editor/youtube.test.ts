import { describe, expect, it } from 'vitest'
import { embedUrl, parseYouTube, watchUrl } from './youtube'

const id = 'dQw4w9WgXcQ'

describe('parseYouTube', () => {
  it.each([
    `https://www.youtube.com/watch?v=${id}`,
    `youtube.com/watch?v=${id}&list=abc`,
    `https://youtu.be/${id}?si=xyz`,
    `https://m.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ])('knows %s', (address) => {
    expect(parseYouTube(address)?.id).toBe(id)
  })

  it.each([
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/@channel',
    'not a link',
  ])('leaves %s alone', (address) => {
    expect(parseYouTube(address)).toBeNull()
  })

  it('starts where the link says', () => {
    const video = parseYouTube(`https://youtu.be/${id}?t=1m30s`)!
    expect(video.start).toBe(90)
    expect(embedUrl(video)).toContain('start=90')
    expect(watchUrl(video)).toBe(`https://www.youtube.com/watch?v=${id}&t=90s`)
  })
})
