import type { Site } from '@shared/facts/sites/sites'

// Recording a stream that is still running, see backend/downloads/record-live.ts.

const LIVE_SITES: readonly Site[] = ['youtube', 'twitch', 'kick', 'tiktok', 'facebook']
export const canRecord = (site: Site): boolean => LIVE_SITES.includes(site)
