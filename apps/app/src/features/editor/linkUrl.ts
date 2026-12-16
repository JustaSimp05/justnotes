// Turns what the user typed in the link field into an address that can be saved,
// or null when it is not a valid address.

const ALLOWED_SCHEMES = ['http:', 'https:', 'mailto:', 'tel:']
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i
const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/

function isValidWebAddress(address: string): boolean {
  try {
    const url = new URL(address)
    // A web address needs a host with a dot (example.com) or localhost.
    return url.hostname.includes('.') || url.hostname === 'localhost'
  } catch {
    return false
  }
}

export function normalizeLinkUrl(input: string): string | null {
  const text = input.trim()
  if (text === '' || /\s/.test(text)) return null

  if (HAS_SCHEME.test(text)) {
    const scheme = text.slice(0, text.indexOf(':') + 1).toLowerCase()
    if (!ALLOWED_SCHEMES.includes(scheme)) return null
    const rest = text.slice(scheme.length)
    if (scheme === 'http:' || scheme === 'https:') {
      return rest.startsWith('//') && isValidWebAddress(text) ? text : null
    }
    return rest === '' ? null : text
  }

  if (EMAIL.test(text)) return `mailto:${text}`
  const address = `https://${text}`
  return isValidWebAddress(address) ? address : null
}
