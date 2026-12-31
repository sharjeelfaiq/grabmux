import { markWords, plain, textHas } from '@shared/facts/search/find-words'
import { oneLine } from '@shared/facts/search/joined'

/** So many letters of each video are kept. YouTube allows half as many. */
export const MOST_OF_DESCRIPTION = 10_000

/**
 * The words that stand below a video on its site, with their lines. Strangers wrote them, so they are only
 * ever shown as text. Characters that are no part of a text are left out.
 */
export const tidyDescription = (text: string): string =>
  text
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/(?![\n\t])\p{Cc}/gu, '')
    .trim()
    .slice(0, MOST_OF_DESCRIPTION)
    // Not the first half of a letter that was cut.
    .replace(/[\ud800-\udbff]$/, '')
    .trimEnd()

const bare = (text: string) => plain(oneLine(text)).trim()

/** On many sites a post has no title, so its words are the title too. Then nobody has to read them twice. */
export const saysMore = (description: string, title: string): boolean =>
  description !== '' && bare(description) !== bare(title)

/** Whether all of these words are in it, wherever its lines end. Nothing is in an empty one. */
export const hasWords = (description: string, words: string): boolean =>
  description !== '' && textHas(words)(oneLine(description))

/** Nothing that turns or hides a part of the address is in it. */
const LINK = /https?:\/\/[^\s\p{C}<>"“”«»]+/giu
/** At its end they belong to the sentence around it. */
const BEHIND = /[.,;:!?'’*،؛۔؟。、！？…]/u

export const LONGEST_ADDRESS = 2000

/** The question before such a link is opened. Its address stands above the note. */
export const LINK_QUESTION = {
  title: 'Open this page in your browser?',
  note: 'Whoever posted the video wrote this address.',
  yes: 'Open',
  no: 'Cancel',
}

/** The address as a browser understands it. Nothing if it only looks like one, or hides where it leads. */
export function safeAddress(text: string): string | undefined {
  try {
    const { protocol, username, password, href } = new URL(text)
    const isPlain = /^https?:$/.test(protocol) && !username && !password
    return isPlain && href.length <= LONGEST_ADDRESS ? href : undefined
  } catch {
    return undefined
  }
}

/** Goes over the link once, because a stranger could write thousands of brackets. */
function linkOf(text: string): string {
  const count = (brackets: RegExp) => text.match(brackets)?.length ?? 0
  // Brackets that were opened before the link do not belong to it.
  let tooMany = count(/[)\]}]/g) - count(/[([{]/g)
  let end = text.length
  for (; end > 0; end--) {
    const last = text.charAt(end - 1)
    const isBracket = /[)\]}]/.test(last)
    if (isBracket ? tooMany <= 0 : !BEHIND.test(last)) break
    if (isBracket) tooMany--
  }
  return text.slice(0, end)
}

/** A link, or the text between two of them. Every second part is what was searched for. */
interface DescriptionPiece {
  parts: string[]
  link: string | null
}

export function piecesOf(description: string, words: string): DescriptionPiece[] {
  const pieces: DescriptionPiece[] = []
  const add = (text: string, link: string | null) => {
    if (text) pieces.push({ parts: markWords(text, words), link })
  }
  let done = 0
  for (const { 0: text, index } of description.matchAll(LINK)) {
    const link = linkOf(text)
    const address = safeAddress(link)
    if (!address) continue
    add(description.slice(done, index), null)
    add(link, address)
    done = index + link.length
  }
  add(description.slice(done), null)
  return pieces
}
