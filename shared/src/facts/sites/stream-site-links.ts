import { isLivePage, LIVE_PAGE } from '@shared/facts/sites/live-page'
import { problem, video, type SiteLinks, type Target } from './link-parts'

const NUMBER = /^\d{1,15}$/
/** A name of several words, like "RedKiteOverTheHill-abc123". */
const NAME = /^[\w-]{1,60}$/
const TWITCH_CLIP = /^[A-Za-z][\w-]{3,120}$/
/** The addresses of Twitch that are not the page of a person. */
const TWITCH_PAGES =
  /^(|directory|downloads|drops|following|friends|inventory|jobs|login|p|search|settings|signup|store|subscriptions|turbo|wallet)$/

/** In a player for other pages, the number has a "v" before it. */
const recording = (id: string | null | undefined): Target => video(id?.replace(/^v/, ''), NUMBER)

/** The page of a channel shows its stream while that runs. Otherwise Grabmux opens the list of its videos. */
function liveOf(channel: string | null): Target {
  const target = video(channel?.toLowerCase(), NAME)
  return 'id' in target ? { id: target.id + LIVE_PAGE } : target
}
const channelOf = (id: string) => id.slice(0, -LIVE_PAGE.length)

function readTwitch({ hostname, searchParams: asked }: URL, parts: string[]): Target {
  const [first = '', second, third] = parts
  if (/^clips\./i.test(hostname)) {
    return video(first === 'embed' ? asked.get('clip') : first, TWITCH_CLIP)
  }
  if (/^player\./i.test(hostname)) {
    return asked.has('video') ? recording(asked.get('video')) : liveOf(asked.get('channel'))
  }
  if (first === 'videos') return recording(second)
  if (first === 'collections') return problem('playlist')
  if (second === 'clip') return video(third, TWITCH_CLIP)
  if (second === 'v' || second === 'video') return recording(third)
  if (second === 'schedule' && asked.has('vodID')) return recording(asked.get('vodID'))
  if (TWITCH_PAGES.test(first)) return problem('no-video')
  // A part of the channel's videos is a list.
  return second || asked.has('filter') ? problem('channel') : liveOf(first)
}

/** Kick names no video without its channel. */
const ON_KICK = /^[\w-]{1,60}\/([\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}|clip_[\w-]{5,60})$/
const KICK_PAGES =
  /^(|auth|browse|categories|category|clips|community-guidelines|dashboard|following|privacy-policy|search|settings|subscriptions|terms-of-service|video|wallet)$/

function readKick({ searchParams: asked }: URL, parts: string[]): Target {
  const [first = '', second, third] = parts
  const channel = first.toLowerCase()
  if (KICK_PAGES.test(channel)) return problem('no-video')
  const clip = asked.get('clip')
  if (clip) return video(`${channel}/${clip}`, ON_KICK)
  if (!second) return liveOf(channel)
  if (!third) return problem('channel')
  return second === 'videos' || second === 'clips'
    ? video(`${channel}/${third}`, ON_KICK)
    : problem('no-video')
}

/** Sites for live streams, which keep recordings of them, and short clips. */
export const STREAM_SITE_LINKS = {
  twitch: {
    hosts: /^((www|go|m|player|clips)\.)?twitch\.tv$/,
    read: readTwitch,
    link: (id) =>
      isLivePage(`twitch:${id}`)
        ? `https://www.twitch.tv/${channelOf(id)}`
        : NUMBER.test(id)
          ? `https://www.twitch.tv/videos/${id}`
          : `https://clips.twitch.tv/${id}`,
  },
  kick: {
    hosts: /^(www\.)?kick\.com$/,
    read: readKick,
    link: (id) => {
      if (isLivePage(`kick:${id}`)) return `https://kick.com/${channelOf(id)}`
      const [channel = '', name = ''] = id.split('/')
      return `https://kick.com/${channel}/${name.startsWith('clip_') ? 'clips' : 'videos'}/${name}`
    },
  },
} satisfies Record<string, SiteLinks>
