import { siteOf } from './sites'

/**
 * On some sites a stream has no name of its own, only the page of its channel. YouTube and Facebook
 * give it the name that its recording keeps.
 */
export const LIVE_PAGE = '/live'
export const isLivePage = (videoId: string): boolean =>
  /^(twitch|kick|tiktok)$/.test(siteOf(videoId)) && videoId.endsWith(LIVE_PAGE)
