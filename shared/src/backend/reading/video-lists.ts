import type { ListEntry, ListPart, ListReply, RequestInput } from '@shared/api'
import type { Failure } from '@shared/failures'
import { readListLink, tabLink, type ChannelTab, type ListLink } from '@shared/list-link'
import { engineLine } from '../engines/version'
import { errorText } from '../error-text'
import { earlierBotCheck } from '../bot-checks'
import type { Logs } from '../logs'
import type { BackendOptions } from '../options'
import { classifyFailure } from '../video/classify-failure'
import { readList, readWhichExist, type ListFacts } from '../video/read-list'
import { ListVideos } from './list-videos'
import type { Readings } from './readings'

/** As many as YouTube tells at once. */
const PART = 100

/** For a wrong name YouTube has no words of its own. */
const NOT_SHOWN =
  /playlist does not exist|playlist type is unviewable|playlist is private|channel does not exist|HTTP Error 40[04]\b/i
const NO_TAB = /This channel does not have a \w+ tab/

const NOT_SHOWN_TEXT: Record<ListLink['kind'], string> = {
  playlist: 'YouTube does not show this playlist. It is private, or the link is wrong.',
  channel: 'YouTube does not show this channel. It is gone, or the link is wrong.',
}

const OTHER_TABS = ['shorts', 'streams', 'playlists'] as const

/** yt-dlp adds the part to the name of a channel, like "NASA - Videos". */
const namesOf = (asked: ListLink, facts: ListFacts): ListFacts =>
  asked.kind === 'channel' ? { ...facts, title: facts.owner ?? facts.title, owner: null } : facts

/** Lists are always read as a guest, so a sign-in would not help them. */
const refusedAsGuest = (failure: Failure): ListReply => ({
  status: 'failed',
  failure: { ...failure, signIn: undefined },
})

/** One list that is read, or was read to its end. */
class OpenList {
  facts: ListFacts | undefined
  readonly entries: ListEntry[] = []
  isComplete = false
  /** Why it was not read to its end. */
  problem: string | undefined
  isClosed = false
  stop: () => Promise<void> = () => Promise.resolve()
  private waiting: (() => void)[] = []

  /** Something new is known. */
  tell(): void {
    const { waiting } = this
    this.waiting = []
    for (const goOn of waiting) goOn()
  }

  /** The videos after so many, as soon as there are enough of them. */
  async after(from: number): Promise<ListPart> {
    while (!this.isComplete && !this.isClosed && this.entries.length < from + PART) {
      await new Promise<void>((done) => this.waiting.push(done))
    }
    const { entries, isComplete, isClosed, problem } = this
    return {
      entries: isClosed ? [] : entries.slice(from),
      isComplete: isComplete || isClosed,
      isCutOff: problem !== undefined,
    }
  }
}

/** Reads the lists that the page shows, one at a time and always as a guest. */
export class VideoLists {
  private current: OpenList | undefined
  private stopTabs: () => Promise<void> = () => Promise.resolve()

  /** For what a list does not tell about its videos. */
  readonly videos: ListVideos

  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'settings'>,
    private readonly logs: Logs,
    readings: Readings,
    private readonly closing: AbortSignal,
  ) {
    this.videos = new ListVideos(readings)
  }

  async open({ link }: RequestInput<'list:open'>): Promise<ListReply> {
    const asked = readListLink(link)
    const list = asked && new OpenList()
    // From here on, closing means this one.
    await this.change(list)
    if (!asked || !list) {
      return { status: 'rejected', message: 'This is not the link of a playlist or a channel.' }
    }
    if (list.isClosed) return { status: 'replaced' }
    const earlier = earlierBotCheck(this.options, 'youtube')
    if (earlier) return refusedAsGuest(earlier)
    const log = this.logs.open(asked.id)
    void this.read(list, asked.url, log)
      .catch((error: unknown) => (list.problem = errorText(error)))
      .finally(() => {
        list.isComplete = true
        list.tell()
        log.close()
      })
    const part = await list.after(0)
    if (list.isClosed) return { status: 'replaced' }
    const { facts, problem } = list
    if (facts) return { status: 'ok', ...namesOf(asked, facts), ...part }
    if (problem && NO_TAB.test(problem)) return { status: 'no-tab' }
    if (problem && NOT_SHOWN.test(problem)) {
      return { status: 'rejected', message: NOT_SHOWN_TEXT[asked.kind] }
    }
    const kind = classifyFailure(problem ?? '')
    return refusedAsGuest(await this.logs.failure(kind, log, asked.id))
  }

  /** Asked beside the first part, so that nobody waits for it. */
  async tabs({ link }: RequestInput<'list:tabs'>): Promise<ChannelTab[]> {
    const asked = readListLink(link)
    if (asked?.kind !== 'channel' || earlierBotCheck(this.options, 'youtube')) return []
    const programs = await this.options.programs()
    if (this.closing.aborted) return []
    await this.stopTabs()
    const log = this.logs.open(asked.id)
    const { found, stop } = readWhichExist(
      programs,
      OTHER_TABS.map((tab) => tabLink(asked, tab)),
      log,
    )
    this.stopTabs = stop
    const links = await found.finally(() => log.close())
    return OTHER_TABS.filter((tab) => links.some((link) => link.endsWith(`/${tab}`)))
  }

  more({ from }: RequestInput<'list:more'>): Promise<ListPart> {
    const nothing = { entries: [], isComplete: true, isCutOff: false }
    return this.current?.after(from) ?? Promise.resolve(nothing)
  }

  async close(): Promise<null> {
    await Promise.all([this.change(undefined), this.stopTabs(), this.videos.close()])
    return null
  }

  /** Stops the open list, and puts another in its place. */
  private async change(next: OpenList | undefined): Promise<void> {
    const { current } = this
    this.current = next
    if (!current) return
    current.isClosed = true
    current.tell()
    await current.stop()
  }

  private async read(list: OpenList, url: string, log: ReturnType<Logs['open']>): Promise<void> {
    const programs = await this.options.programs()
    if (list.isClosed || this.closing.aborted) return
    log.write(engineLine(programs.ytDlp.version))
    const run = readList(programs, url, log, {
      onFacts: (facts) => (list.facts = facts),
      onEntry: (entry) => {
        list.entries.push(entry)
        if (list.entries.length % PART === 0) list.tell()
      },
    })
    list.stop = run.stop
    list.problem = (await run.finished)?.output
  }
}
