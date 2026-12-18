// A name that any system accepts for the file of an exported note, made from its title.

const NOT_ALLOWED = /[\\/:*?"<>|]/g
// Windows does not accept these names, with or without an extension.
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
const MAX_LENGTH = 80

// The other control characters (the usual ones, tab and line break, are spaces by now).
function withoutControls(text: string): string {
  return Array.from(text, (char) => (char.charCodeAt(0) < 32 ? '-' : char)).join('')
}

export function exportFileBase(title: string, fallback = 'note'): string {
  let name = withoutControls(title.replace(/\s+/g, ' ')).replace(NOT_ALLOWED, '-').trim()
  // A name cannot end with a dot or a space on Windows, nor start with a dot (hidden file).
  name = name.replace(/^\.+/, '').replace(/[. ]+$/, '')
  // Cut by letters, not by pieces of a letter such as an emoji.
  name = Array.from(name)
    .slice(0, MAX_LENGTH)
    .join('')
    .trim()
    .replace(/[. ]+$/, '')
  if (name === '' || RESERVED.test(name)) return name === '' ? fallback : `${name}-`
  return name
}

// The extension of a picture file from its type; unknown types keep their bytes as "bin".
export function pictureExtension(mimeType: string): string {
  switch (mimeType.toLowerCase()) {
    case 'image/png':
      return 'png'
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg'
    case 'image/gif':
      return 'gif'
    case 'image/webp':
      return 'webp'
    case 'image/avif':
      return 'avif'
    case 'image/bmp':
      return 'bmp'
    case 'image/svg+xml':
      return 'svg'
    default:
      return 'bin'
  }
}
