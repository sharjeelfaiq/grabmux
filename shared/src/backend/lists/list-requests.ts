import type { Handlers } from '@shared/backend/answer-request'
import { AppRequests } from '@shared/backend/app-requests'
import type { FollowedLists } from './followed-lists'
import type { OutsideLists } from './outside-lists'
import type { VideoLists } from './video-lists'

type Answer<N extends keyof Handlers> = Handlers[N]

/** Answers the requests about playlists, channels, kept lists and the search. */
export abstract class ListRequests extends AppRequests {
  protected abstract readonly lists: VideoLists
  protected abstract readonly followed: FollowedLists

  get outsideLists(): OutsideLists {
    return this.lists.outside
  }

  'list:open': Answer<'list:open'> = (input) => this.lists.open(input)
  'list:tabs': Answer<'list:tabs'> = (input) => this.lists.tabs(input)
  'list:more': Answer<'list:more'> = (input) => this.lists.more(input)
  'list:read-video': Answer<'list:read-video'> = (input) => this.lists.videos.read(input)
  'list:close': Answer<'list:close'> = () => this.lists.close()
  'kept:get': Answer<'kept:get'> = async () => this.lists.kept.list()
  'kept:add': Answer<'kept:add'> = async (input) => this.lists.kept.add(input)
  'kept:change': Answer<'kept:change'> = async (input) => this.followed.change(input)
  'kept:pause': Answer<'kept:pause'> = async (input) => this.followed.pause(input)
  'kept:remove': Answer<'kept:remove'> = async (input) => this.lists.kept.remove(input)
  'kept:look': Answer<'kept:look'> = (input) => this.followed.lookNow(input)
  'kept:stop': Answer<'kept:stop'> = () => this.lists.kept.stop()
  'kept:show': Answer<'kept:show'> = async (input) => this.lists.kept.show(input)
  'kept:skip': Answer<'kept:skip'> = async (input) => this.lists.kept.skip(input)
  'search:start': Answer<'search:start'> = (input) => this.lists.search.start(input)
  'search:stop': Answer<'search:stop'> = () => this.lists.search.stop()
}
