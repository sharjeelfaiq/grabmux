import type { SignInSite } from '@shared/facts/sites/sites'

interface SessionSite {
  /** The address in the steps for the user, and the only one whose cookies are kept. */
  host: string
  /** Cookies that only someone who is signed in has. */
  proof: readonly string[]
}

export const SESSION_SITES: Record<SignInSite, SessionSite> = {
  youtube: { host: 'youtube.com', proof: ['LOGIN_INFO'] },
  tiktok: { host: 'tiktok.com', proof: ['sessionid'] },
  facebook: { host: 'facebook.com', proof: ['c_user', 'xs'] },
  instagram: { host: 'instagram.com', proof: ['sessionid'] },
  x: { host: 'x.com', proof: ['auth_token'] },
  reddit: { host: 'reddit.com', proof: ['reddit_session'] },
}

/** Whether a cookie of this domain belongs to the site. */
export const isOfSite = (site: SignInSite, domain: string): boolean => {
  const { host } = SESSION_SITES[site]
  const name = domain.toLowerCase().replace(/^\./, '')
  return /^[a-z0-9.-]+$/.test(name) && (name === host || name.endsWith(`.${host}`))
}
