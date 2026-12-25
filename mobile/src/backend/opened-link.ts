import { checkVideoLink, linkFromAddress } from '@shared/video-link'

/**
 * The video that another app asked for. A grabmux:// address can only name a video. Shared text
 * can have words around the link, such as the title.
 */
export function linkIn(text: string): string | undefined {
  const named = linkFromAddress(text)
  if (named) return named
  if (/^grabmux:/i.test(text)) return undefined
  for (const part of text.split(/\s+/)) {
    // A sentence can put the link in brackets or end right after it.
    const word = part.replace(/^[("'<«]+|[)"'>».,!]+$/g, '')
    const check = checkVideoLink(word)
    if (word.includes('/') && check.ok) return check.url
  }
  // The page explains what is wrong with it.
  return /https?:\/\/\S+/.exec(text)?.[0]
}
