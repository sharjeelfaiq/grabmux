import { nameLength, nameRoom } from '@platform/system'
import { idOnSite, isUntested } from '@shared/facts/sites/sites'

const RESERVED = /^(con|prn|aux|nul|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])$/i

/** What people see as one character can consist of several, which must stay together. */
function characters(text: string): string[] {
  // The JavaScript engine of the Android app has no Segmenter.
  if ('Segmenter' in Intl) return [...new Intl.Segmenter().segment(text)].map((one) => one.segment)
  return text.match(JOINED) ?? []
}
/* eslint-disable no-misleading-character-class -- Each of these is meant alone. */
/** Accents, vowel signs and colours, which belong to the character before them. */
const EXTRA =
  '[\\u0300-\\u036f\\u0591-\\u05c7\\u0610-\\u061a\\u064b-\\u065f\\u0670\\u06d6-\\u06dc\\u06df-\\u06e8\\u06ea-\\u06ed' +
  '\\u0900-\\u0903\\u093a-\\u094f\\u0951-\\u0957\\u0962\\u0963\\u0981-\\u0983\\u09bc-\\u09cd\\u0a01-\\u0a03\\u0a3c-\\u0a51' +
  '\\u0e31\\u0e34-\\u0e3a\\u0e47-\\u0e4e\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\ufe00-\\ufe0f\\u{1f3fb}-\\u{1f3ff}\\u{e0020}-\\u{e007f}]'
const JOINED = new RegExp(
  `(?:[\\u{1f1e6}-\\u{1f1ff}]{2}|[^])${EXTRA}*(?:\\u200d[^]${EXTRA}*)*`,
  'gu',
)
/* eslint-enable no-misleading-character-class */

/** So much of a text as fits into a name, without what Windows and Android refuse. */
export function shortName(text: string, room: number): string {
  const clean = text
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  let name = ''
  let length = 0
  for (const character of characters(clean)) {
    length += nameLength(character)
    if (length > Math.max(room, 0)) break
    name += character
  }
  name = name.replace(/[. ]+$/, '')
  return RESERVED.test(name.split('.')[0]?.trim() ?? '') ? `_${name}` : name
}

/**
 * Builds "Title [id]" so that Windows and Android accept it in the given folder. Files with the
 * same name and a longer ending need extra room. A title without any usable character needs the ID.
 */
export function safeFileName(
  title: string,
  id: string,
  folder: string,
  extraRoom = 0,
  /** Stands after the title, however long that is. */
  ending = ` [${id}]`,
): string {
  // Leaves room for " (99)" and the file type.
  const name = shortName(title, nameRoom(folder) - nameLength(ending) - 10 - extraRoom)
  return name ? `${name}${ending}` : id
}

/** What tells videos with the same title apart. A whole address is too long for that. */
export function idForName(videoId: string): string {
  const id = idOnSite(videoId)
  // Some IDs have a slash or a colon in them, like those of stories, Kick and Bluesky.
  if (!isUntested(videoId)) return id.replace(/[#/:]/g, '-')
  const [page = '', place] = id.split('#')
  const last = page.split('?')[0]!.split('/').findLast(Boolean) ?? 'video'
  const plain = last.replace(/\.(mp4|m4v|webm|mov|mkv|m3u8|mpd|mp3|m4a|html?|php)$/i, '')
  const short = plain.replace(/[^\w.-]+/g, '-').slice(0, 40)
  return place ? `${short}-${place}` : short
}

const LONGEST_FOLDER = 80

/** The name of a list as a folder. It leaves room for the names of the files in it. */
export function safeFolderName(name: string, folder: string): string {
  const room = Math.min(LONGEST_FOLDER, Math.floor(nameRoom(folder) / 2))
  // A dot at the start would hide the folder on Android.
  return shortName(name.replace(/^[. /\\]+/, ''), room) || 'Videos'
}
