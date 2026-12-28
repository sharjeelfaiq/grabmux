import type { DetailsReply, KeptList, Post, Video } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import type { ListLink } from '@shared/facts/lists/list-link'
import type { SeveralLinks } from '@shared/facts/sites/video-link'

/** What the page shows for the link in the field. */
export type VideoState =
  | { status: 'empty' }
  | { status: 'rejected'; message: string }
  /** Opening a story can be seen by others, so the user is told before the first one. */
  | { status: 'before-story' }
  /** Nobody tested this site, so the user decides whether to try. */
  | { status: 'untested'; site: string }
  | { status: 'loading'; isUpdating?: boolean }
  | { status: 'ready'; video: Video; post?: Post }
  /** The link opens a list of videos, see list-store.ts. */
  | { status: 'list'; list: ListLink; kept?: KeptList }
  /** The results of a search, see search-store.ts. */
  | { status: 'search' }
  /** The user pasted several links, which can only go to the queue. */
  | { status: 'several'; found: SeveralLinks }
  | {
      status: 'failed'
      failure: Failure
      /** Why the update was not installed. */ problem?: string
    }

/** What an answer about one link leads to. */
export function stateOf(reply: Exclude<DetailsReply, { status: 'list' }>): VideoState {
  switch (reply.status) {
    case 'ok':
      return { status: 'ready', video: reply.video, post: reply.post }
    case 'rejected':
      return { status: 'rejected', message: reply.message }
    case 'failed':
      return reply
    case 'replaced':
      return { status: 'loading' }
  }
}
