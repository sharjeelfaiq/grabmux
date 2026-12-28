import { COOKIE_FILE } from '@shared/facts/saved/link-file'
import { SITES, type SignInSite } from '@shared/facts/sites/sites'
import { isOfSite, SESSION_SITES } from './session-sites'

const HTTP_ONLY = /^#HttpOnly_/

/** Leaves out the cookies of every other site, so they are never saved or sent. */
export function onlyOf(site: SignInSite, text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => {
      const isNote = line.startsWith('#') && !HTTP_ONLY.test(line)
      return isNote || !line.trim() || isOfSite(site, line.replace(HTTP_ONLY, '').split('\t')[0]!)
    })
    .join('\n')
}

/** Explains why a cookie file cannot be used. Never includes cookie values. */
export function sessionProblem(text: string, site: SignInSite = 'youtube'): string | undefined {
  const { host, proof } = SESSION_SITES[site]
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (!COOKIE_FILE.test(lines[0] ?? ''))
    return 'it is not a cookies.txt file in the Netscape format'

  const cookies = lines
    .map((line) => line.replace(HTTP_ONLY, ''))
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.split('\t'))
  if (cookies.length === 0 || cookies.some((fields) => fields.length !== 7)) {
    return `it contains no readable cookies of ${host}`
  }
  if (cookies.some(([domain = '']) => !isOfSite(site, domain))) {
    return `it also contains cookies for other sites. Export ${host} only`
  }
  const has = (name: string) => cookies.some((fields) => fields[5] === name && fields[6])
  if (!proof.every(has)) {
    return `you were not signed in to ${SITES[site]} when you exported it`
  }
  return undefined
}
