import { z } from 'zod'
import { siteOf, type Site } from './sites'

// Recording a stream that is still running, see backend/video/record-live.ts.

/** When a recording ends by itself, if the stream has not ended before. */
export const recordingLimitSchema = z.union([
  z.strictObject({ minutes: z.int().positive().max(1440) }),
  // Counted as the app shows sizes, so of 1024 kilobytes.
  z.strictObject({ megabytes: z.int().positive().max(1_000_000) }),
])
export type RecordingLimit = z.infer<typeof recordingLimitSchema>

const LIVE_SITES: readonly Site[] = ['youtube', 'twitch', 'kick', 'tiktok', 'facebook']
export const canRecord = (site: Site): boolean => LIVE_SITES.includes(site)

/**
 * On some sites a stream has no name of its own, only the page of its channel. YouTube and Facebook
 * give it the name that its recording keeps.
 */
export const LIVE_PAGE = '/live'
export const isLivePage = (videoId: string): boolean =>
  /^(twitch|kick|tiktok)$/.test(siteOf(videoId)) && videoId.endsWith(LIVE_PAGE)
