import { z } from 'zod'
import { inWordsOf } from '@shared/common/count-videos'
import { FAILURE_TEXTS, UNTESTED_TEXTS, type Explanation } from './failure-texts'
import { plannedFactsSchema } from '@shared/facts/live/planned'
import { siteSchema } from '@shared/facts/sites/site-schema'
import { isKnown, nameOfSite, type Site } from '@shared/facts/sites/sites'
import { dateInSentence } from '@shared/ui/common/date-text'

export type FailureKind = keyof typeof FAILURE_TEXTS
export const FAILURES: Record<FailureKind, Explanation> = { ...FAILURE_TEXTS }

/** For a system where some of these words are wrong. Called once, when the app starts. */
export function rewordFailures(
  words: Partial<Record<FailureKind, Partial<Pick<Explanation, 'title' | 'message'>>>>,
): void {
  for (const [kind, text] of Object.entries(words) as [FailureKind, object][]) {
    FAILURES[kind] = { ...FAILURES[kind], ...text }
  }
}

/** Then only the user can go on, with the password of the video. */
export const asksForPassword = (kind: FailureKind): boolean =>
  kind === 'password' || kind === 'wrong-password'

/** Then the next video of the same site would fail too, or make a block worse. */
export const isAboutSite = (kind: FailureKind): boolean =>
  kind === 'bot-check' || kind === 'rate-limit' || kind === 'account-check'

const ABOUT_DEVICE: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'network',
  'proxy',
  'disk-full',
  'folder',
  'engine',
])
/** It says something about the connection or this device, so every other video would fail too. */
export const isAboutDevice = (kind: FailureKind): boolean => ABOUT_DEVICE.has(kind)

/** The same texts name another site for its videos. */
export function explain(kind: FailureKind, site: Site = 'youtube'): Explanation {
  const { title, message, next } = (!isKnown(site) && UNTESTED_TEXTS[kind]) || FAILURES[kind]
  const name = (text: string) => inWordsOf(site, text).replaceAll('YouTube', nameOfSite(site))
  return { title: name(title), message: name(message), next }
}

/**
 * False when the video itself is the reason, so the next attempt would fail in the same way. A
 * sign-in that the user adds later can open a video with an age limit.
 */
export const canTryAgain = (kind: FailureKind): boolean =>
  FAILURES[kind].next !== 'another-link' || kind === 'age-check'

export const failureSchema = z.object({
  kind: z.enum(Object.keys(FAILURES) as [FailureKind, ...FailureKind[]]),
  /** Where the video is. Missing for failures that have nothing to do with a site. */
  site: siteSchema.optional(),
  /** Names the log for "Open log" and "Copy log". Null if there is none. */
  log: z.string().nullable(),
  /**
   * Set when YouTube may have changed: whether a newer download engine exists. 'preview' offers a
   * preview version, and 'preview-known' only mentions it, because it was offered before.
   */
  engineUpdate: z.enum(['available', 'none', 'unknown', 'preview', 'preview-known']).optional(),
  /** The program of Grabmux that is missing or damaged. */
  program: z.string().optional(),
  /** Set when a sign-in may help: whether one was in use. */
  signIn: z.enum(['none', 'not-accepted']).optional(),
  /** The site was not asked now, because it asked for proof at this time, in milliseconds. */
  askedAt: z.number().optional(),
  /** When it starts. */
  planned: plannedFactsSchema.optional(),
})
export type Failure = z.infer<typeof failureSchema>

const PREVIEW =
  'The download engine is up to date. A preview version of it has newer repairs and may fix this. You can choose it in Settings, and go back there.'
const ENGINE_UPDATE = {
  available: 'A download engine update is available and may fix this.',
  none: 'The download engine is up to date, so a fix is not available yet. Try again later.',
  unknown: 'Grabmux could not check for a download engine update. Try again when you are online.',
  preview: PREVIEW,
  'preview-known': PREVIEW,
}

export const spareAccount = (name: string) =>
  `${name} may ban an account that is used this way, so take a spare one and never your main one.`

/** Whoever may not watch the video on the site cannot save it either. */
function ageMessage({ site = 'youtube', signIn }: Failure) {
  const name = nameOfSite(site)
  if (signIn === 'not-accepted') {
    return `${name} also refuses it with your sign-in. That account may not be allowed to watch videos with an age limit, or the sign-in has expired. Grabmux does not try anything else.`
  }
  return signIn === 'none'
    ? `${name} shows this video only to adults who are signed in. If you have an account that may watch it, you can use its sign-in. ${spareAccount(name)}`
    : explain('age-check', site).message
}

/** What happened. What the user can do about it is in ui/sign-in/bot-check.ts. */
function botCheckMessage({ kind, site = 'youtube', signIn, askedAt }: Failure) {
  const name = nameOfSite(site)
  return [
    explain(kind, site).message,
    askedAt !== undefined &&
      `That was ${dateInSentence(askedAt)}. Grabmux has not asked ${name} again since then, because more requests can make it last longer.`,
    signIn === 'not-accepted' &&
      `${name} did not accept the saved sign-in, which may have expired.`,
  ]
    .filter((text) => text !== false)
    .join('\n')
}

/** Everything about one failure on one line, where nothing can be pressed. */
export function failureInWords(failure: Failure, message = failureMessage(failure)): string {
  const { title } = explain(failure.kind, failure.site)
  return `${title}. ${message.replaceAll('\n', ' ')}`
}

/** The message for one failure, with what is known about engine updates. */
export function failureMessage(failure: Failure): string {
  const { kind, site, engineUpdate, signIn, program } = failure
  if (kind === 'bot-check') return botCheckMessage(failure)
  if (kind === 'age-check') return ageMessage(failure)
  const { message } = explain(kind, site)
  if (kind === 'story' && signIn === 'not-accepted') {
    return 'Instagram did not accept the saved sign-in, which has probably expired. Add a new one to open stories.'
  }
  if (signIn === 'not-accepted') {
    return `${nameOfSite(site ?? 'youtube')} did not accept the saved sign-in, which may have expired. ${message}`
  }
  if (program) return `The program ${program} is missing or was changed. ${message}`
  return kind === 'extraction' && engineUpdate
    ? `${message} ${ENGINE_UPDATE[engineUpdate]}`
    : message
}
