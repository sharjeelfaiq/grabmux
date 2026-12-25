import type { ListReply } from '@shared/api'
import type { Failure } from '@shared/failures'
import type { ListLink } from '@shared/list-link'
import type { ListFacts } from '../video/read-list'

/** For a wrong name YouTube has no words of its own. */
const NOT_SHOWN =
  /playlist does not exist|playlist type is unviewable|playlist is private|channel does not exist|HTTP Error 40[04]\b/i
const NO_TAB = /This channel does not have a \w+ tab/

/** What yt-dlp says of a list that is private or not there. */
export const isNotShown = (problem: string): boolean => NOT_SHOWN.test(problem)

/** What yt-dlp says when a channel does not have this part. */
export const lacksTab = (problem: string): boolean => NO_TAB.test(problem)

/** yt-dlp adds the part to the name of a channel, like "NASA - Videos". */
export const namesOf = (asked: ListLink, facts: ListFacts): ListFacts =>
  asked.kind === 'channel' ? { ...facts, title: facts.owner ?? facts.title, owner: null } : facts

/** Lists are always read as a guest, so a sign-in would not help them. */
export const asGuest = (failure: Failure): Failure => ({ ...failure, signIn: undefined })

export const refusedAsGuest = (failure: Failure): ListReply => ({
  status: 'failed',
  failure: asGuest(failure),
})
