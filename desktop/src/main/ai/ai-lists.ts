import { linkTo } from '@shared/facts/sites/video-link'
import { wordsIn } from '@shared/facts/search/search'
import type { Outside } from '../outside/outside'
import { problemOf } from '../outside/read-outside'
import type { AiRules } from './ai-rules'
import { LongReads } from './long-reads'
import { Refusal } from './refusal'
import { seen, strange } from './strangers'

const MOST_FOUND = 10
const MOST_IN_LIST = 30

type Lists = Outside['around']['backend']['outsideLists']
type Found = Awaited<ReturnType<Lists['open']>>

/** What an AI app learns about the videos of a search or a list. */
interface AiList {
  /** Of the channel or the playlist. */
  name: string
  videos: { title: string; channel: string; seconds: number | null; link: string }[]
}

/** Finds videos for AI apps, always without a sign-in. Nothing is saved. */
export class AiLists {
  private readonly reads = new LongReads<AiList>()

  constructor(
    private readonly outside: Outside,
    private readonly rules: AiRules,
  ) {}

  search(typed: string): Promise<AiList> {
    const words = wordsIn(seen(typed))
    if (!words) {
      throw new Refusal(
        'Search with up to 200 characters. For a link, use read_video or list_videos.',
        'wrong-use',
      )
    }
    return this.ask('search', words, (lists, signal) => lists.search(words, MOST_FOUND, signal))
  }

  open(link: string): Promise<AiList> {
    return this.ask('list', link, (lists, signal) => lists.open(link, MOST_IN_LIST, signal))
  }

  private ask(
    did: 'search' | 'list',
    wanted: string,
    read: (lists: Lists, signal: AbortSignal) => Promise<Found>,
  ): Promise<AiList> {
    return this.reads.ask(`${did} ${wanted}`, async () => {
      this.rules.count()
      const found = await read(this.outside.around.backend.outsideLists, this.rules.patience())
      if ('failure' in found) {
        const { kind, message } = problemOf(found.failure)
        throw new Refusal(message, kind)
      }
      if ('message' in found) throw new Refusal(found.message, 'no-list')
      this.rules.note(did, did === 'search' ? wanted : found.name || wanted)
      return {
        name: strange(found.name),
        videos: found.entries.map(({ id, title, channel, durationSeconds }) => ({
          title: strange(title ?? ''),
          channel: strange(channel ?? (did === 'list' ? found.name : '')),
          seconds: durationSeconds,
          link: linkTo(id),
        })),
      }
    })
  }
}
