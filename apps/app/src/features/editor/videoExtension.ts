import type { Node as ProseNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension } from '@tiptap/react'
import { openLink } from './openLink'
import { embedUrl, parseYouTube, thumbnailUrl, watchUrl } from './youtube'
import type { YouTubeVideo } from './youtube'

// Shows a player under every paragraph that has a YouTube link. The player is only painted: the
// note keeps the link as it was written, and nothing of the video is stored.

export type VideoLabels = {
  play: string
  // Opens the video outside the app, for when it cannot be played here.
  open: string
}

const URL_IN_TEXT =
  /(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s<>"']+/gi

// The videos of a line, each one once: the links, and the addresses written as plain text.
function videosOf(block: ProseNode): YouTubeVideo[] {
  const addresses: string[] = []
  block.forEach((child) => {
    for (const mark of child.marks) {
      if (mark.type.name === 'link') addresses.push(String(mark.attrs.href ?? ''))
    }
  })
  for (const match of block.textContent.matchAll(URL_IN_TEXT)) addresses.push(match[0])
  const videos = new Map<string, YouTubeVideo>()
  for (const address of addresses) {
    const video = parseYouTube(address)
    if (video && !videos.has(video.id)) videos.set(video.id, video)
  }
  return [...videos.values()]
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = text
  element.className = className
  element.addEventListener('click', onClick)
  return element
}

// The picture of the video with a button. The player itself, and its data, is only loaded when
// the user asks to play it.
function createPlayer(video: YouTubeVideo, labels: VideoLabels): HTMLElement {
  const box = document.createElement('div')
  box.contentEditable = 'false'
  box.className = `my-2 flex w-full flex-col gap-1 ${video.vertical ? 'max-w-64' : 'max-w-xl'}`

  const screen = document.createElement('div')
  screen.className = `relative w-full overflow-hidden rounded-lg border border-line bg-surface ${
    video.vertical ? 'aspect-9/16' : 'aspect-video'
  }`

  const picture = document.createElement('img')
  picture.src = thumbnailUrl(video)
  picture.alt = ''
  picture.loading = 'lazy'
  picture.className = 'absolute inset-0 size-full object-cover'
  // Without internet there is no picture: the button stays.
  picture.addEventListener('error', () => picture.remove())

  const play = button(
    `▶ ${labels.play}`,
    'absolute inset-0 m-auto h-fit w-fit cursor-pointer rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    () => {
      const frame = document.createElement('iframe')
      frame.src = embedUrl(video)
      frame.title = labels.play
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      frame.allowFullscreen = true
      // YouTube refuses to play when it is not told which app asks.
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.className = 'absolute inset-0 size-full border-0'
      screen.replaceChildren(frame)
    },
  )

  screen.append(picture, play)
  const outside = button(
    labels.open,
    'w-fit cursor-pointer text-xs text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent',
    () => openLink(watchUrl(video)),
  )
  box.append(screen, outside)
  return box
}

function players(doc: ProseNode, labels: VideoLabels): DecorationSet {
  const decorations: Decoration[] = []
  const seen = new Map<string, number>()
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    if (node.type.spec.code) return false
    for (const video of videosOf(node)) {
      const nth = seen.get(video.id) ?? 0
      seen.set(video.id, nth + 1)
      decorations.push(
        Decoration.widget(pos + node.nodeSize, () => createPlayer(video, labels), {
          // The same key keeps the same player while the text around it is edited, so a video
          // that is playing goes on.
          key: `youtube-${video.id}-${video.start}-${nth}`,
          // What happens inside the player is not for the editor.
          stopEvent: () => true,
          ignoreSelection: true,
          side: -1,
        }),
      )
    }
    return false
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey<DecorationSet>('youtubePlayers')

export const YouTubePlayers = Extension.create<{ labels: VideoLabels }>({
  name: 'youtubePlayers',
  addOptions: () => ({ labels: { play: '', open: '' } }),
  addProseMirrorPlugins() {
    const { labels } = this.options
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_config, state) => players(state.doc, labels),
          apply: (tr, current) => (tr.docChanged ? players(tr.doc, labels) : current),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ]
  },
})
