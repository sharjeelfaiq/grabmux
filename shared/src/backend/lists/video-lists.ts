import type { ListEntry, ListPart, ListReply, RequestInput } from '@shared/api'
import {
  readListLink,
  tabLink,
  type ChannelTab,
  type ListLink,
} from '@shared/facts/lists/list-link'
import { siteOf } from '@shared/facts/sites/sites'
import { engineLine } from '@shared/backend/engines/version'
import { errorText } from '@shared/backend/common/error-text'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { OutsideLists } from './outside-lists'
import { readList, readWhichExist, type ListFacts } from './read-list'
import { KeptLists, type ShownList } from './kept-lists'
import { lacksTab, namesOf, refusedAsGuest, whyNotShown } from './list-answers'
import { ListVideos } from './list-videos'
import type { Readings } from '@shared/backend/video/readings'
import { Search } from '@shared/backend/search/search'

/** As many as the site tells at once. */
const partOf = (id: string): number => (siteOf(id) === 'youtube' ? 100 : 15)

const OTHER_TABS = ['shorts', 'streams', 'playlists'] as const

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

  private readonly part: number

  constructor(private readonly asked: ListLink) {
    this.part = partOf(asked.id)
  }

  /** Once something is known about it. */
  get shown(): ShownList | undefined {
    const { asked, facts, entries } = this
    return facts && { link: asked.url, title: namesOf(asked, facts).title, entries }
  }

  add(entry: ListEntry): void {
    this.entries.push(entry)
    if (this.entries.length % this.part === 0) this.tell()
  }

  /** Something new is known. */
  tell(): void {
    const { waiting } = this
    this.waiting = []
    for (const goOn of waiting) goOn()
  }

  /** The videos after so many, as soon as there are enough of them. */
  async after(from: number): Promise<ListPart> {
    while (!this.isComplete && !this.isClosed && this.entries.length < from + this.part) {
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
  /** Those that the user keeps. */
  readonly kept: KeptLists
  readonly search: Search
  /** For AI apps. What they read never takes the place of what the page shows. */
  readonly outside: OutsideLists

  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'settings' | 'kept' | 'pictures'>,
    private readonly logs: Logs,
    readings: Readings,
    private readonly closing: AbortSignal,
  ) {
    this.videos = new ListVideos(readings)
    this.search = new Search(options, logs, closing)
    this.outside = new OutsideLists(options, logs, closing)
    this.kept = new KeptLists(options, logs, () => this.shown, closing)
  }

  async open({ link }: RequestInput<'list:open'>): Promise<ListReply> {
    const asked = readListLink(link)
    const list = asked && new OpenList(asked)
    // From here on, closing means this one.
    await this.change(list)
    if (!asked || !list) {
      return { status: 'rejected', message: 'This is not the link of a list.' }
    }
    if (list.isClosed) return { status: 'replaced' }
    const earlier = earlierBotCheck(this.options, siteOf(asked.id))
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
    const message = part.entries.length === 0 && problem && whyNotShown(asked, problem)
    if (message) return { status: 'rejected', message }
    if (facts) return { status: 'ok', ...namesOf(asked, facts), ...part }
    if (problem && lacksTab(problem)) return { status: 'no-tab' }
    const kind = classifyFailure(problem ?? '')
    return refusedAsGuest(await this.logs.failure(kind, log, asked.id))
  }

  private get shown(): ShownList | undefined {
    return this.current?.shown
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
      onEntry: (entry, picture) => {
        this.options.pictures.know({ id: entry.id, thumbnailUrl: picture })
        list.add(entry)
      },
    })
    list.stop = run.stop
    list.problem = (await run.finished)?.output
  }
}
