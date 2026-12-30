import type { KeptList, LookReply, QueueState, RequestInput } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { siteOf, type Site } from '@shared/facts/sites/sites'
import { MOST_AT_ONCE, type FollowTimes } from '@shared/facts/lists/follow'
import { readListLink } from '@shared/facts/lists/list-link'
import { nextTime } from '@shared/facts/queue/next-time'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import type { ConnectionGuard } from '@shared/backend/internet/connection'
import type { FollowState } from '@shared/backend/database/kept-lists'
import type { Notice } from '@shared/backend/app/notices'
import type { BackendOptions } from '@shared/backend/options'
import type { QueueRun } from '@shared/backend/queue/queue-parts'
import type { VideoQueue } from '@shared/backend/queue/video-queue'
import type { Tell } from '@shared/backend/app/teller'
import { FollowLimits } from './follow-limits'
import { fullNotice, savedNotice, stoppedNotice, tooManyNotice } from './follow-notices'
import type { KeptLists } from './kept-lists'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
/** A timer for a whole day would stand still while the device sleeps. */
const TICK_MS = 10_000

type Options = Pick<BackendOptions, 'kept' | 'settings' | 'mayStartQueue' | 'renewal'>

/** The next time that the user chose. */
function regular({ every, at }: FollowTimes, now: number): number {
  return nextTime(at, every === 'day' ? now : now + 6 * DAY) ?? now + DAY
}

const siteOfList = ({ link }: KeptList): Site => siteOf(readListLink(link)?.id ?? '')

/** Saves the new videos of those lists for which the user wants this, once a day or once a week. */
export class FollowedLists {
  private timer: ReturnType<typeof setInterval> | undefined
  private isBusy = false
  /** How many looks the user is waiting for. */
  private asked = 0
  private isClosed = false
  private checking: number | null = null
  /** Tells the page that the lists have changed. */
  private changes = 0
  /** What the queue saves for them: the number in the queue, and the title of the list. */
  private readonly saving = new Map<number, string>()
  private readonly limits: FollowLimits

  constructor(
    private readonly options: Options,
    private readonly lists: KeptLists,
    private readonly queue: () => Pick<VideoQueue, 'additions' | 'schedule' | 'state'>,
    private readonly guard: Pick<ConnectionGuard, 'mayDownload'>,
    private readonly tell: Tell,
    private readonly onChange: () => void,
    /** Replaced in tests. */
    private readonly now: () => number = () => Date.now(),
  ) {
    this.limits = new FollowLimits(options.kept, now)
    this.watch()
  }

  /** For the page. */
  get state(): QueueState['follow'] {
    return { checking: this.checking, changes: this.changes }
  }

  /** The device has to stay awake for it. */
  get isLooking(): boolean {
    return this.isBusy
  }

  /** When the system has to wake Grabmux, if it can. */
  get nextLook(): number | undefined {
    const times = this.active().map(({ follow }) => follow.nextAt)
    return times.length > 0 ? Math.min(...times) : undefined
  }

  change(input: RequestInput<'kept:change'>): KeptList[] {
    const { id, follow: wanted } = input
    this.lists.change(input)
    const before = this.options.kept.follow(id)
    if (!wanted) this.options.kept.setFollow(id, null)
    else if (!before) {
      // What the list has now is old, and only a look can tell what that is.
      const state = { isPaused: false, nextAt: this.now(), waits: null, passed: null }
      this.options.kept.setFollow(id, { ...wanted, ...state })
    } else if (before.every !== wanted.every || before.at !== wanted.at) {
      const nextAt = before.passed ? regular(wanted, this.now()) : before.nextAt
      this.options.kept.setFollow(id, { ...before, ...wanted, nextAt })
    }
    return this.afterChange()
  }

  /** What came meanwhile is saved when the user goes on. */
  pause({ id, isPaused }: RequestInput<'kept:pause'>): KeptList[] {
    const follow = this.options.kept.follow(id)
    if (follow) this.options.kept.setFollow(id, { ...follow, isPaused })
    return this.afterChange()
  }

  /** The user wants to know what is new. In a followed list, that is saved as well. */
  async lookNow({ id }: RequestInput<'kept:look'>): Promise<LookReply> {
    this.asked++
    const failure = await this.check(id).finally(() => this.asked--)
    if (this.options.kept.follow(id)) this.changed()
    return { lists: this.lists.list(), failure }
  }

  /** Looks into the lists that are due. The system calls it too, when it has woken Grabmux for this. */
  look(isCalled = false): void {
    if (this.isBusy || this.asked > 0 || this.due().length === 0) return
    if (!isCalled && !(this.options.mayStartQueue?.() ?? true)) return
    this.isBusy = true
    void this.lookIntoAll()
      .catch(() => undefined)
      .finally(() => {
        this.isBusy = false
        this.checking = null
        if (!this.isClosed) this.changed()
      })
  }

  /** What to say in place of the usual words when the queue saved new videos of these lists. */
  notice({ saved, failed, stop, isPaused }: QueueRun): Notice | undefined {
    const items = this.queue().state().items
    const titles = new Set<string>()
    const isFull = this.followed().some(({ follow }) => follow.waits === 'day-limit')
    let own = 0
    let waiting = 0
    for (const [id, title] of this.saving) {
      const state = items.find((item) => item.id === id)?.state
      if (state === 'waiting' && !isFull) continue
      this.saving.delete(id)
      if (state === 'waiting') waiting++
      if (state !== 'done') continue
      titles.add(title)
      own++
    }
    if (waiting > 0) {
      this.changed()
      return fullNotice(own, waiting)
    }
    if (own === 0 || stop || isPaused) return undefined
    return savedNotice(own, [...titles], { saved, failed })
  }

  close(): void {
    this.isClosed = true
    clearInterval(this.timer)
  }

  private async lookIntoAll(): Promise<void> {
    // At night nobody else would do it.
    await this.options.renewal.look()
    const seen = new Set<number>()
    for (;;) {
      // An answer about one list can be the end for others of its site.
      const next = this.due().find(({ id }) => !seen.has(id))
      if (!next) return
      seen.add(next.id)
      this.checking = next.id
      this.changed()
      const site = siteOfList(next)
      if (earlierBotCheck(this.options, site)) this.stopSite(site)
      else if (await this.guard.mayDownload()) await this.check(next.id)
      else this.later(next.id, 'connection')
    }
  }

  /** Asks the site. Answers with why that did not work. */
  private async check(id: number): Promise<Failure | null> {
    const before = this.list(id)
    const { failure } = await this.lists.look({ id })
    const list = this.list(id)
    const follow = this.options.kept.follow(id)
    // The user may have changed it meanwhile.
    if (!list || !follow || follow.isPaused) return failure
    if (failure?.kind === 'bot-check') this.stopSite(siteOfList(list))
    else if (failure?.kind === 'network') this.later(id, 'connection')
    else if (failure) this.goOn(id, follow, 'not-read')
    // Otherwise the look was stopped, and is made again.
    else if (list.lookedAt !== before?.lookedAt) this.take(list, follow)
    return failure
  }

  private take(list: KeptList, follow: FollowState): void {
    const { id, title, quality, folder, isGone } = list
    this.freeSite(siteOfList(list))
    const found = this.options.kept.findings(id)?.found ?? []
    if (isGone) return this.goOn(id, follow, null)
    if (!follow.passed) {
      return this.goOn(id, { ...follow, passed: found.map((video) => video.id) }, null)
    }
    const old = new Set(follow.passed)
    const fresh = found.filter((video) => !old.has(video.id))
    if (fresh.length > MOST_AT_ONCE) {
      this.goOn(id, follow, 'too-many')
      if (follow.waits === 'too-many') return
      return this.tell(tooManyNotice(title, fresh.length))
    }
    // What is left out stays new, and the next look finds it again.
    if (!this.limits.hasRoomFor(fresh.length))
      return this.options.kept.setFollow(id, {
        ...follow,
        waits: 'day-limit',
        nextAt: regular({ every: 'day', at: follow.at }, this.now()),
      })
    this.goOn(id, follow, null)
    if (fresh.length === 0) return
    const { additions, schedule } = this.queue()
    const wanted = {
      ...{ name: folder, keptId: id, quality, isNumbered: false },
      // The user wants the queue to start at another time.
      start: schedule.state?.phase !== 'waiting',
      videos: fresh.map((video, index) => ({
        id: video.id,
        title: (video.title ?? video.id).slice(0, 500),
        place: index + 1,
      })),
    }
    const ids = additions.addNew(wanted, true)
    this.limits.countVideos(ids.length)
    for (const one of ids) this.saving.set(one, title)
  }

  /** Tries again soon, because the site has not said anything. */
  private later(id: number, waits: FollowState['waits']): void {
    const follow = this.options.kept.follow(id)
    if (follow) this.options.kept.setFollow(id, { ...follow, waits, nextAt: this.now() + HOUR })
  }

  private goOn(id: number, follow: FollowState, waits: FollowState['waits']): void {
    this.options.kept.setFollow(id, { ...follow, waits, nextAt: regular(follow, this.now()) })
  }

  /** The user decides when this site is asked again. */
  private stopSite(site: Site): void {
    const lists = this.ofSite(site).filter(({ follow }) => follow.waits !== 'bot-check')
    for (const { id, follow } of lists)
      this.options.kept.setFollow(id, { ...follow, waits: 'bot-check' })
    if (lists.length > 0) this.tell(stoppedNotice(site))
  }

  /** It has answered the user, so the others are looked at again at their usual time. */
  private freeSite(site: Site): void {
    for (const { id, follow } of this.ofSite(site))
      if (follow.waits === 'bot-check') this.goOn(id, follow, null)
  }

  private ofSite(site: Site) {
    return this.followed().filter(({ list }) => siteOfList(list) === site)
  }

  private list(id: number): KeptList | undefined {
    return this.lists.list().find((one) => one.id === id)
  }

  private followed() {
    return this.lists.list().flatMap((list) => {
      const follow = this.options.kept.follow(list.id)
      return follow ? [{ id: list.id, list, follow }] : []
    })
  }

  /** Those that go on without the user. */
  private active() {
    return this.followed().filter(({ id, follow }) => {
      if (follow.isPaused || follow.waits === 'bot-check') return false
      if (follow.waits !== 'too-many') return true
      const old = new Set(follow.passed)
      const found = this.options.kept.findings(id)?.found ?? []
      return found.filter((video) => !old.has(video.id)).length <= MOST_AT_ONCE
    })
  }

  private due(): KeptList[] {
    const now = this.now()
    return this.active().flatMap(({ list, follow }) => (follow.nextAt <= now ? [list] : []))
  }

  /** Also the system hears when Grabmux looks next. */
  private afterChange(): KeptList[] {
    this.watch()
    this.look()
    this.changed()
    return this.lists.list()
  }

  private changed(): void {
    this.changes++
    this.onChange()
  }

  private watch(): void {
    clearInterval(this.timer)
    if (this.followed().length > 0) this.timer = setInterval(() => this.look(), TICK_MS)
  }
}
