import { isCode } from '@shared/facts/send/send-address'
import { cleanLink, linkFromAddress } from '@shared/facts/sites/video-link'

/**
 * The video or the list that another app asked for. A grabmux:// address can only name one of them. Shared text
 * can have words around the link, such as the title.
 */
export function linkIn(text: string): string | undefined {
  // The camera has read the code on the other device. The page asks the user before anything is sent.
  if (isCode(text)) return text
  const named = linkFromAddress(text)
  if (named) return named
  if (/^grabmux:/i.test(text)) return undefined
  for (const part of text.split(/\s+/)) {
    // A sentence can put the link in brackets or end right after it.
    const word = part.replace(/^[("'<«]+|[)"'>».,!]+$/g, '')
    const link = word.includes('/') && cleanLink(word)
    if (link) return link
  }
  // The page explains what is wrong with it.
  return /https?:\/\/\S+/.exec(text)?.[0]
}
