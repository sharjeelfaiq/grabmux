import type { QueueState } from '@shared/api'
import { failureMessage, isAboutSite, type Failure } from '@shared/facts/problems/failures'
import { siteOf, type Site } from '@shared/facts/sites/sites'
import type { QueueOutcome } from './queue-parts'
import type { SavedQueueItem } from './queue-store'

/** Then the site itself has a problem, and the others would fail too. */
const MOST_ERRORS = 3

type Block = QueueState['blocked'][number]

/** The sites that must not be asked now: those that refused, and the one that was asked just now. */
export class BlockedSites {
  private readonly blocks = new Map<Site, Block>()
  private readonly askedAt = new Map<Site, number>()
  /** How many videos in a row it could not send. */
  private readonly errors = new Map<Site, number>()

  /** The pause lies between two videos of one site, so that long queues ask less often. */
  constructor(
    private readonly pauseMs: number,
    /** Why a site must not be asked without a word from the user, also since an earlier start. */
    private readonly earlier: (site: Site) => Failure | undefined = () => undefined,
  ) {}

  /** In the order in which they refused. */
  list(): Block[] {
    return [...this.blocks.values()]
  }

  /** Why these do not go on, when only videos of such sites are left. The user may remove those too. */
  firstOf(items: SavedQueueItem[]): Block | null {
    const isLeft = (site: Site) =>
      items.some(({ state, videoId }) => state === 'waiting' && siteOf(videoId) === site)
    return this.list().find(({ site }) => isLeft(site)) ?? null
  }

  has(videoId: string): boolean {
    const site = siteOf(videoId)
    const failure = this.blocks.has(site) ? undefined : this.earlier(site)
    if (failure) this.blocks.set(site, { site, failure, message: failureMessage(failure) })
    return this.blocks.has(site)
  }

  /** Answers whether the failure says something about the site and not about the video. */
  add(videoId: string, block: Omit<Block, 'site'>): boolean {
    const site = siteOf(videoId)
    const errors = (this.errors.get(site) ?? 0) + (block.failure.kind === 'server' ? 1 : 0)
    this.errors.set(site, errors)
    if (!isAboutSite(block.failure.kind) && errors < MOST_ERRORS) return false
    if (!this.blocks.has(site)) this.blocks.set(site, { site, ...block })
    return true
  }

  /** The user wants to try them again. */
  clear(): void {
    this.errors.clear()
    this.blocks.clear()
  }

  asked(videoId: string, result?: QueueOutcome['result']): void {
    if (result === 'saved') this.errors.delete(siteOf(videoId))
    this.askedAt.set(siteOf(videoId), Date.now())
  }

  /** How long the next video of this site has to wait. */
  pauseFor(videoId: string): number {
    const at = this.askedAt.get(siteOf(videoId))
    // The clock of the system can be set back.
    return at === undefined ? 0 : Math.min(this.pauseMs, at + this.pauseMs - Date.now())
  }
}
