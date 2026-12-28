import { isDeepStrictEqual } from 'node:util'
import { SYSTEM } from '@platform/system'
import type { AppName } from '@shared/facts/app/function-parts'
import { aboutFunction, FUNCTION_IDS, type FunctionId } from '@shared/facts/app/functions'
import {
  ENOUGH,
  HINT_IDS,
  hintsOn,
  type Did,
  type Hint,
  type HintId,
  type Wish,
} from '@shared/facts/guide/hints'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import type { BackendOptions } from '@shared/backend/options'
import { compareVersions } from '@shared/backend/engines/version'
import { endHints, type GuideState } from './guide-state'

const APPS = { Windows: 'windows', Android: 'phone' } as const
/** The last published versions that did not tell what is new. */
const BEFORE_NEWS = { windows: '1.6.0', phone: '1.0.0' }

type GuideOptions = Pick<BackendOptions, 'settings' | 'history' | 'kept' | 'version'>

/** Decides which hint fits, and what is new. The page decides when there is room for it. */
export class Guide {
  constructor(
    private readonly options: GuideOptions,
    private readonly now: () => Date = () => new Date(),
    private readonly app: AppName = APPS[SYSTEM],
  ) {}

  /** What the user has just done. Answers with the hint that fits now. */
  note(did: Did): Hint | null {
    const { pastes, singles, same } = this.state
    switch (did.did) {
      case 'paste': {
        if (did.links === 'several') {
          this.end(['several'])
          break
        }
        const at = this.now().getTime()
        this.change({ pastes: pastes + 1, singles: [...singles, at].slice(-ENOUGH.singles) })
        break
      }
      case 'watch':
        if (did.knowsWays) this.end(['watch'])
        else this.change({ hasWatched: true })
        break
      case 'choose': {
        // As it is kept, where a value that is not set is not there at all.
        const wish = JSON.parse(JSON.stringify(did.wish)) as Wish | null
        const times = isDeepStrictEqual(wish, same?.wish) ? same!.times + 1 : 1
        this.change({ same: wish && { wish, times } })
      }
    }
    return this.hint()
  }

  /** At most one a day, and only what the user has not used yet. */
  hint(): Hint | null {
    if (this.options.history.count === 0) return null
    this.endUsed()
    const { ended, days } = this.state
    const today = this.today()
    const shownToday = HINT_IDS.find((id) => days[id]?.includes(today))
    const mayCome = (id: HintId) =>
      !ended.includes(id) &&
      (shownToday === undefined ? (days[id]?.length ?? 0) < ENOUGH.days : id === shownToday)
    for (const id of hintsOn(this.app).filter(mayCome)) {
      const hint = this.due(id)
      if (hint) return hint
    }
    return null
  }

  shown(id: HintId): void {
    const { days } = this.state
    const before = days[id] ?? []
    const today = this.today()
    if (!before.includes(today)) this.change({ days: { ...days, [id]: [...before, today] } })
  }

  end(ids: readonly HintId[]): void {
    endHints(this.options.settings, ids)
  }

  /** What came with this version, and nothing after a first installation or a version that only repairs. */
  news(): FunctionId[] {
    const { history, settings, version } = this.options
    const { seen } = this.state
    if (seen === version) return []
    const isFirst = seen === null && history.count === 0 && !settings.get().noticeRead
    const before = seen ?? BEFORE_NEWS[this.app]
    const fresh = isFirst
      ? []
      : FUNCTION_IDS.filter((id) => {
          const since = aboutFunction(id)[this.app]?.since
          return (
            since !== undefined &&
            compareVersions(since, before) > 0 &&
            compareVersions(since, version) <= 0
          )
        })
    if (fresh.length === 0) this.newsSeen()
    return fresh
  }

  newsSeen(): void {
    this.change({ seen: this.options.version })
  }

  private due(id: HintId): Hint | null {
    const { history } = this.options
    const { pastes, singles, hasWatched, same } = this.state
    switch (id) {
      case 'follow': {
        const channel = history.channels().find(({ videos }) => videos >= ENOUGH.videos)
        return channel
          ? { id, channel: channel.name, link: channel.link, videos: channel.videos }
          : null
      }
      case 'several': {
        const [first, ...others] = singles
        const last = others.at(-1)
        const isQuick = singles.length >= ENOUGH.singles && last! - first! <= ENOUGH.singlesWithinMs
        return isQuick ? { id } : null
      }
      case 'preset':
        return same && same.times >= ENOUGH.sameChoices ? { id, wish: same.wish } : null
      case 'collections':
        return history.count >= ENOUGH.saved ? { id, videos: history.count } : null
      case 'watch':
        return hasWatched ? { id } : null
      case 'share':
        return pastes >= ENOUGH.pastes ? { id } : null
    }
  }

  /** Whoever has used a function never sees its hint, also after they gave it up again. */
  private endUsed(): void {
    const { kept, history, settings } = this.options
    const isOwn = ({ id }: { id: string }) => !FIRST_PRESETS.some((first) => first.id === id)
    const used: HintId[] = []
    if (kept.list().length > 0) used.push('follow')
    if (history.collections.list().length > 0) used.push('collections')
    if (settings.get().presets.some(isOwn)) used.push('preset')
    this.end(used)
  }

  private get state(): GuideState {
    return this.options.settings.guide
  }

  private change(change: Partial<GuideState>): void {
    this.options.settings.guide = { ...this.state, ...change }
  }

  /** In the time of the user, like 2026-12-28. */
  private today(): string {
    const now = this.now()
    const two = (part: number) => `${part}`.padStart(2, '0')
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  }
}
