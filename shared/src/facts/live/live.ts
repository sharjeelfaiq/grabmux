import { siteOf, type Site } from '@shared/facts/sites/sites'

// Recording a stream that is still running, see backend/downloads/record-live.ts.

const LIVE_SITES: readonly Site[] = ['youtube', 'twitch', 'kick', 'tiktok', 'facebook']
export const canRecord = (site: Site): boolean => LIVE_SITES.includes(site)

/**
 * On some sites a stream has no name of its own, only the page of its channel. YouTube and Facebook
 * give it the name that its recording keeps.
 */
export const LIVE_PAGE = '/live'
export const isLivePage = (videoId: string): boolean =>
  /^(twitch|kick|tiktok)$/.test(siteOf(videoId)) && videoId.endsWith(LIVE_PAGE)
