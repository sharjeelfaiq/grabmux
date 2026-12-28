import { checkInList, type SeveralLinks } from '@shared/facts/sites/video-link'

/** A thousand links have about 60 KB, and any file can be chosen. */
export const MAX_LINK_FILE = 1024 * 1024
export const TOO_LARGE = 'This file is too large for a list of links.'
export const NOT_READ = 'This file could not be read.'
const NOT_A_TEXT = 'This file is not a text. Choose a text file (.txt) with one link on each line.'
/** The first line of a file with exported sign-ins. */
export const COOKIE_FILE = /^# (Netscape )?HTTP Cookie File/
const IS_A_SIGN_IN =
  'This file has sign-ins in it and no links, so Grabmux did not use it. Anyone who has it can use the accounts. Delete it if you do not need it.'
/** All but tabs and the ends of lines. A picture or a document has them, and a text never. */
const NO_TEXT = /[^\P{Cc}\t-\r]/u

/** Notepad and Excel can write a text in two bytes for each letter, and say so at its beginning. */
export function decodeText(bytes: Uint8Array): string {
  const [first, second] = bytes
  if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (first === 0xfe && second === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  return new TextDecoder().decode(bytes)
}

/**
 * Reads a file with one link on each line. Empty lines and those that begin with # say nothing.
 * Answers with a sentence when it is no such file.
 */
export function readLinkFile(name: string, text: string): SeveralLinks | string {
  if (NO_TEXT.test(text)) return NOT_A_TEXT
  if (COOKIE_FILE.test(text.replace(/^\uFEFF/, ''))) return IS_A_SIGN_IN
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/[\r\n]+/)
    .flatMap((line) => line.trim() || [])
    .filter((line) => !line.startsWith('#'))
  const links = new Map<string, string>()
  const refused: SeveralLinks['refused'] = []
  let repeated = 0
  for (const line of lines) {
    const check = checkInList(line)
    if (!check.ok) refused.push({ text: line.slice(0, 200), message: check.message })
    else if (links.has(check.id)) repeated++
    else links.set(check.id, check.url)
  }
  if (lines.length === 0) return 'There is no link in this file.'
  const list = name.replace(/\.\w{1,5}$/, '').trim() || 'Links'
  return { links: [...links.values()], refused, leftOut: 0, file: { name: list, repeated } }
}

/** The title stands above each link, where the reader leaves it out. */
export const writeLinkFile = (videos: readonly { title: string; url: string }[]): string =>
  videos
    .map(({ title, url }) =>
      title === url ? `${url}\n` : `# ${title.replace(/\s+/g, ' ')}\n${url}\n`,
    )
    .join('')
