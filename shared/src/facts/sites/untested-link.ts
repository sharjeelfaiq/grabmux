import { parseUrl } from './parse-url'
import { isPublicAddress } from '@shared/facts/internet/public-address'
import { OTHER } from './sites'
import { checkVideoLink, type LinkCheck } from './video-link'

/** What only tells a site who shared a link, and from where. */
const ABOUT_SHARING = /^(utm_\w+|fbclid|gclid|dclid|msclkid|igshid|igsh|mc_[ce]id|_ga|ref_src)$/i
/** No page needs more, and the address names the video everywhere in Grabmux. */
const LONGEST = 1000

/**
 * Like checkVideoLink, and also takes the links of sites that nobody tested. Their videos are named by
 * their whole address, because nobody knows which part of it matters.
 */
export function checkAnyLink(text: string): LinkCheck {
  const check = checkVideoLink(text)
  const url = parseUrl(text.trim())
  if (check.ok || check.problem !== 'other-site' || !url) return check
  // Only an old link still begins with http.
  url.protocol = 'https:'
  url.hash = ''
  for (const name of [...url.searchParams.keys()]) {
    if (ABOUT_SHARING.test(name)) url.searchParams.delete(name)
  }
  if (!isPublicAddress(url)) {
    const message = 'This address is not on the public internet. Grabmux opens only public pages.'
    return { ...check, message }
  }
  const page = url.href.slice('https://'.length)
  if (page.length > LONGEST) return { ...check, message: 'This link is too long for Grabmux.' }
  // The start page of a site shows many things, and never one video.
  if (/^[^/]+\/$/.test(page)) {
    return {
      ...check,
      message: 'This link opens a whole website. Open the video and copy its link.',
    }
  }
  return { ok: true, id: OTHER + page, url: url.href }
}
