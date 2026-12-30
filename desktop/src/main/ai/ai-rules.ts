import type { AiDeed } from '@shared/api'
import type { SettingsStore } from '@shared/backend/database/settings'
import { NOTICE } from '../outside/read-outside'
import { Refusal } from './refusal'
import { strange } from './strangers'

const HOUR = 60 * 60 * 1000
/** An AI app can repeat a mistake very quickly, and sites block who asks too often. */
const MOST_REQUESTS = 40
/** No site is asked for these. They say a lot about the user. */
const MOST_LOOKS = 60
const KEPT_DEEDS = 20
const PATIENCE_MS = 2 * 60 * 1000

type Store = Pick<SettingsStore, 'get' | 'aiRequests' | 'aiLooks' | 'aiDeeds' | 'aiConnectedAt'>

/** What holds for all AI apps together, and what the user sees of them. */
export class AiRules {
  private stopping = new AbortController()

  constructor(
    private readonly settings: Store,
    private readonly now: () => number = Date.now,
  ) {}

  connected(): void {
    this.settings.aiConnectedAt = this.now()
  }

  /** The user can switch it off at any time. */
  checkAllowed(): void {
    const { aiApps, noticeRead } = this.settings.get()
    if (!aiApps) {
      throw new Refusal(
        'The user has not allowed AI apps to use Grabmux. They can switch this on in the settings of Grabmux.',
        'not-allowed',
      )
    }
    if (!noticeRead) throw new Refusal(NOTICE, 'notice')
  }

  checkSavedAllowed(): void {
    this.checkAllowed()
    if (this.settings.get().aiSavedVideos) return
    throw new Refusal(
      'AI apps may not look into saved videos. The user can switch on "Let AI apps look into saved videos" in Settings.',
      'saved-not-allowed',
    )
  }

  /** Before a site is asked. */
  count(): void {
    this.settings.aiRequests = this.counted(
      this.settings.aiRequests,
      MOST_REQUESTS,
      `AI apps may ask sites for something ${MOST_REQUESTS} times in an hour with Grabmux, so that no site blocks the user.`,
    )
  }

  countLook(): void {
    this.settings.aiLooks = this.counted(
      this.settings.aiLooks,
      MOST_LOOKS,
      `AI apps may look at ${MOST_LOOKS} pictures of saved videos in an hour with Grabmux.`,
    )
  }

  /** Remembered in the database, so that closing Grabmux does not begin a new hour. */
  private counted(times: number[], most: number, why: string): number[] {
    const now = this.now()
    const lately = times.filter((at) => at <= now && now - at < HOUR)
    if (lately.length < most) return [...lately, now]
    const minutes = Math.ceil((lately[0]! + HOUR - now) / 60_000)
    throw new Refusal(`${why} Try again in ${minutes} min.`, 'too-often')
  }

  /** The user sees it in Settings. */
  note(did: AiDeed['did'], about: string): void {
    const deed = { at: this.now(), did, about: strange(about) }
    this.settings.aiDeeds = [deed, ...this.settings.aiDeeds].slice(0, KEPT_DEEDS)
  }

  /** Ends what a site is asked, after a while or when the user stops all AI apps. */
  patience(): AbortSignal {
    return AbortSignal.any([AbortSignal.timeout(PATIENCE_MS), this.stopping.signal])
  }

  stop(): void {
    this.stopping.abort()
    this.stopping = new AbortController()
  }
}
