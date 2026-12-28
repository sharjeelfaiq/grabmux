import type { ListLink } from '@shared/facts/lists/list-link'
import { readSiteLink } from './site-links'
import { isMusic } from './sites'

const NAME = /^[\p{L}\p{M}\p{N}_-]{1,255}$/u

/** Sets, albums and what one person has uploaded. */
export function musicListIn(url: URL, names: string[]): ListLink | undefined {
  const { site, target } = readSiteLink(url) ?? {}
  if (!site || !isMusic(site) || !target || !('problem' in target)) return undefined
  const [first = '', second = '', third = ''] = names
  const isList = target.problem === 'playlist'
  if (!isList && target.problem !== 'channel') return undefined
  if (site === 'bandcamp') {
    const artist = url.hostname.toLowerCase()
    if (!isList || !NAME.test(second)) return undefined
    const id = `bandcamp:${artist.split('.')[0]}/album/${second}`
    return { kind: 'playlist', id, url: `https://${artist}/album/${second}` }
  }
  const page = site === 'soundcloud' ? 'https://soundcloud.com' : 'https://www.mixcloud.com'
  // The address of a player has the number of a set in place of names.
  if (!url.hostname.replace(/^(www|m|beta)\./, '').startsWith(site) || !NAME.test(first))
    return undefined
  if (!isList) {
    const uploads = site === 'soundcloud' ? 'tracks' : 'uploads/'
    return {
      kind: 'profile',
      id: `${site}:${first}`,
      url: `${page}/${encodeURI(first)}/${uploads}`,
    }
  }
  if (!NAME.test(third)) return undefined
  const name = `${first}/${second}/${third}`
  const end = site === 'mixcloud' ? '/' : ''
  return { kind: 'playlist', id: `${site}:${name}`, url: `${page}/${encodeURI(name)}${end}` }
}
