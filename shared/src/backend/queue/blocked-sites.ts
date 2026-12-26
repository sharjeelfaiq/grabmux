import type { QueueState } from '@shared/api'
import { failureMessage, isAboutSite, type Failure } from '@shared/failures'
import { siteOf, type Site } from '@shared/sites'

type Block = QueueState['blocked'][number]

/** The sites that must not be asked now: those that refused, and the one that was asked just now. */
export class BlockedSites {
  private readonly blocks = new Map<Site, Block>()
  private readonly askedAt = new Map<Site, number>()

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

  has(videoId: string): boolean {
    const site = siteOf(videoId)
    const failure = this.blocks.has(site) ? undefined : this.earlier(site)
    if (failure) this.blocks.set(site, { site, failure, message: failureMessage(failure) })
    return this.blocks.has(site)
  }

  /** Answers whether the failure says something about the site and not about the video. */
  add(videoId: string, block: Omit<Block, 'site'>): boolean {
    if (!isAboutSite(block.failure.kind)) return false
    const site = siteOf(videoId)
    if (!this.blocks.has(site)) this.blocks.set(site, { site, ...block })
    return true
  }

  /** The user wants to try them again. */
  clear(): void {
    this.blocks.clear()
  }

  asked(videoId: string): void {
    this.askedAt.set(siteOf(videoId), Date.now())
  }

  /** How long the next video of this site has to wait. */
  pauseFor(videoId: string): number {
    const at = this.askedAt.get(siteOf(videoId))
    // The clock of the system can be set back.
    return at === undefined ? 0 : Math.min(this.pauseMs, at + this.pauseMs - Date.now())
  }
}
