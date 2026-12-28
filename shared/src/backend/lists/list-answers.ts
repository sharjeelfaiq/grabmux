import type { ListReply } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { namesOfCollection, type ListLink } from '@shared/facts/lists/list-link'
import { siteOf, nameOfSite } from '@shared/facts/sites/sites'
import type { ListFacts } from './read-list'

/** For a wrong name YouTube has no words of its own. */
const NOT_SHOWN =
  /playlist does not exist|playlist type is unviewable|playlist is private|channel does not exist|account is (likely either )?private|HTTP Error 4(00|04|10)\b|^ERROR: Not found/im
const NO_TAB = /This channel does not have a \w+ tab/

const WITH_PASSWORD = /protected by a password/

const NO_VIDEOS = /does not have any videos posted/
/** TikTok does not say why it keeps something back. */
const NOT_FOR_GUESTS = /Unable to extract secondary user ID|named no videos/

/** What yt-dlp says of a list that is private or not there. */
export const isNotShown = (problem: string): boolean => NOT_SHOWN.test(problem)

/** What yt-dlp says when a channel does not have this part. */
export const lacksTab = (problem: string): boolean => NO_TAB.test(problem)

const NOT_SHOWN_TEXT: Record<ListLink['kind'], string> = {
  playlist: 'YouTube does not show this playlist. It is private, or the link is wrong.',
  channel: 'YouTube does not show this channel. It is gone, or the link is wrong.',
  profile: 'This profile is private or gone. Grabmux saves only public videos.',
  collection: 'This collection is private or gone. Grabmux saves only public videos.',
}

/** In place of a list without any video, or nothing when something else went wrong. */
export function whyNotShown({ kind, id }: ListLink, problem: string): string | undefined {
  if (isNotShown(problem)) return NOT_SHOWN_TEXT[kind].replace('YouTube', nameOfSite(siteOf(id)))
  if (WITH_PASSWORD.test(problem)) {
    return `This ${kind} has a password. Grabmux asks for one only for a single video: open it and paste its link.`
  }
  if (NO_VIDEOS.test(problem)) return `This ${kind} has no videos.`
  if (!NOT_FOR_GUESTS.test(problem)) return undefined
  return `TikTok shows no videos of this ${kind} to Grabmux. It may want a sign-in for them, or the ${kind} is empty, private or gone. Grabmux reads lists only without a sign-in. Single videos work: open one and paste its link.`
}

/** From "gamesdonequick - Clips Top All" and "xQc - Videos sorted by Date". */
function partOfChannel(title: string): string {
  const [, name, part] = /^(.+) - ([\w ]+?)(?: sorted by .+| Top \w+)$/.exec(title) ?? []
  if (!name || !part) return title
  return /^(All )?Videos$/.test(part) ? name : `${name} - ${part}`
}

/** yt-dlp adds the part to the name of a channel, like "NASA - Videos". */
export function namesOf(asked: ListLink, facts: ListFacts): ListFacts {
  if (asked.kind === 'collection' && siteOf(asked.id) === 'tiktok')
    return { ...facts, ...namesOfCollection(asked) }
  if (/^(twitch|kick):/.test(asked.id)) return { ...facts, title: partOfChannel(facts.title) }
  return asked.kind === 'channel'
    ? { ...facts, title: facts.owner ?? facts.title, owner: null }
    : facts
}

/** Lists are always read as a guest, so a sign-in would not help them. */
export const asGuest = (failure: Failure): Failure => ({ ...failure, signIn: undefined })

export const refusedAsGuest = (failure: Failure): Extract<ListReply, { status: 'failed' }> => ({
  status: 'failed',
  failure: asGuest(failure),
})
