import { z } from 'zod'
import { inWordsOf } from './count-videos'
import { plannedFactsSchema } from './planned'
import { SITE_IDS, SITES, type Site } from './sites'
import { dateInSentence } from './ui/date-text'

interface Explanation {
  title: string
  message: string
  /**
   * The one thing to do next: ask for another link, read this link again, start
   * the same download again, continue a paused one, or nothing that Grabmux can help with.
   */
  next: 'another-link' | 'read-again' | 'try-again' | 'continue' | 'merge-again' | 'none'
}

/** Every way a video can fail, with the text that the window shows. */
const TEXTS = {
  private: {
    title: 'This video is private',
    message: 'Only people chosen by its owner can watch it, so Grabmux cannot save it.',
    next: 'another-link',
  },
  removed: {
    title: 'This video was removed',
    message: 'It is no longer on YouTube, so it cannot be saved.',
    next: 'another-link',
  },
  unavailable: {
    title: 'YouTube says this video is not available',
    message:
      'It may have been removed, the link may be wrong, or it may not be shown where you are.',
    next: 'another-link',
  },
  'not-public': {
    title: 'YouTube does not say that everyone can see this video',
    message:
      'With your sign-in, Grabmux could see it. It saves public videos only, so it left this one out.',
    next: 'another-link',
  },
  withheld: {
    title: 'YouTube does not give out this video',
    message:
      'It did not say why. The video may have been removed, or it may be an episode of a short drama. Grabmux cannot save every one of those.',
    next: 'another-link',
  },
  'members-only': {
    title: 'This video is for channel members',
    message: 'Only paying members of the channel can watch it. Grabmux saves public videos only.',
    next: 'another-link',
  },
  purchase: {
    title: 'This video has to be paid for',
    message: 'YouTube sells or rents it, or shows it only to subscribers. Grabmux cannot save it.',
    next: 'another-link',
  },
  preview: {
    title: 'YouTube plays only a short part of this video',
    message:
      'All of it is for paying subscribers. Grabmux does not save a part as if it were the whole.',
    next: 'another-link',
  },
  password: {
    title: 'This video has a password',
    message:
      'Its owner gave it only to some people. If you have it, Grabmux uses it once to read the video, and keeps it nowhere.',
    next: 'read-again',
  },
  'wrong-password': {
    title: 'This password was not accepted',
    message: 'Check it for capital letters and spaces, then type it again.',
    next: 'read-again',
  },
  region: {
    title: 'This video is blocked in your country',
    message: 'Its owner has not made it available where you are.',
    next: 'another-link',
  },
  live: {
    title: 'This live stream cannot be saved now',
    message:
      'Grabmux records running streams of YouTube, Twitch, Kick, TikTok and Facebook, when you open their link on its own. After a stream has ended, its site can need some hours to make a video of it.',
    next: 'another-link',
  },
  'not-live': {
    title: 'This channel is not live now',
    message:
      'Open the link again when the stream has started. Streams that have ended are saved like other videos, if the site keeps them.',
    next: 'read-again',
  },
  upcoming: {
    title: 'This video has not started yet',
    message: 'There is nothing to save before that.',
    next: 'read-again',
  },
  drm: {
    title: 'This video is copy-protected',
    message:
      'YouTube sends it only with copy protection (DRM). Grabmux does not save protected videos.',
    next: 'another-link',
  },
  'age-check': {
    title: 'YouTube asks for your age',
    message: 'This video is shown only to signed-in adults, so Grabmux cannot save it.',
    next: 'another-link',
  },
  'sign-in': {
    title: 'YouTube asks for a sign-in',
    message:
      'It shows this video only to people who are signed in, or it has had too many requests from you. Wait a while, then try again.',
    next: 'read-again',
  },
  story: {
    title: 'YouTube did not show this story',
    message:
      'It shows stories only to people who are signed in, and most of them for one day. This one may have ended.',
    next: 'read-again',
  },
  'no-video': {
    title: 'There is no video in this post',
    message: 'Grabmux saves videos and their sound, not photos or text.',
    next: 'another-link',
  },
  elsewhere: {
    title: 'There is no video of YouTube in this post',
    message:
      'It only links to another page. If the video is there, open that page and paste its own link here.',
    next: 'another-link',
  },
  'bot-check': {
    title: 'YouTube asked for proof that you are not a bot',
    message:
      'Wait a while before you try again. If you use a VPN, turn it off. Another connection, like the hotspot of your phone, may work too, but it uses mobile data.',
    next: 'read-again',
  },
  'no-files': {
    title: 'YouTube has nothing of what you chose',
    message:
      'You wanted only the files beside this video, and it has none of them. You can save the video itself.',
    next: 'none',
  },
  'rate-limit': {
    title: 'YouTube is limiting your connection',
    message: 'It has had too many requests from you. Wait an hour, then try again.',
    next: 'read-again',
  },
  network: {
    title: 'YouTube could not be reached',
    message: 'Check your internet connection, then try again.',
    next: 'try-again',
  },
  refused: {
    title: 'YouTube refused to send the video',
    message: 'Its download links may have expired. Read the video again to get new ones.',
    next: 'read-again',
  },
  extraction: {
    title: 'Grabmux could not read this video',
    message: 'YouTube may have changed something.',
    next: 'read-again',
  },
  'disk-full': {
    title: 'The drive is full',
    message: 'The download is paused. Free some space or choose another folder, then continue.',
    next: 'continue',
  },
  folder: {
    title: 'The save folder cannot be used',
    message:
      'The download is paused. The folder may be locked, moved or disconnected. Make it available or choose another one, then continue.',
    next: 'continue',
  },
  merge: {
    title: 'Picture and sound could not be joined',
    message: 'Both were downloaded, but the finished video could not be made from them.',
    next: 'merge-again',
  },
  check: {
    title: 'The finished file is not complete',
    message: 'Grabmux checked it and found a problem, so it was not saved as a finished video.',
    next: 'merge-again',
  },
  engine: {
    title: 'Part of Grabmux is missing or damaged',
    message: 'Your antivirus may have removed it. Install Grabmux again to repair it.',
    next: 'none',
  },
  unknown: {
    title: 'Something went wrong',
    message: 'Grabmux does not recognise this problem. Try again, and check the log if it returns.',
    next: 'try-again',
  },
} as const satisfies Record<string, Explanation>

export type FailureKind = keyof typeof TEXTS
export const FAILURES: Record<FailureKind, Explanation> = { ...TEXTS }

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
  kind === 'bot-check' || kind === 'rate-limit'

const ABOUT_DEVICE: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'network',
  'disk-full',
  'folder',
  'engine',
])
/** It says something about the connection or this device, so every other video would fail too. */
export const isAboutDevice = (kind: FailureKind): boolean => ABOUT_DEVICE.has(kind)

/** The same texts name another site for its videos. */
export function explain(kind: FailureKind, site: Site = 'youtube'): Explanation {
  const { title, message, next } = FAILURES[kind]
  const name = (text: string) => inWordsOf(site, text).replaceAll('YouTube', SITES[site])
  return { title: name(title), message: name(message), next }
}

/** False when the video itself is the reason, so the next attempt would fail in the same way. */
export const canTryAgain = (kind: FailureKind): boolean => FAILURES[kind].next !== 'another-link'

export const failureSchema = z.object({
  kind: z.enum(Object.keys(FAILURES) as [FailureKind, ...FailureKind[]]),
  /** Where the video is. Missing for failures that have nothing to do with a site. */
  site: z.enum(SITE_IDS).optional(),
  /** Names the log for "Open log" and "Copy log". Null if there is none. */
  log: z.string().nullable(),
  /**
   * Set when YouTube may have changed: whether a newer download engine exists. 'preview' offers a
   * preview version, and 'preview-known' only mentions it, because it was offered before.
   */
  engineUpdate: z.enum(['available', 'none', 'unknown', 'preview', 'preview-known']).optional(),
  /** Set after the bot check: whether a YouTube sign-in was in use. */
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

/** One line for each thing to know. Nothing is sure to help, so nothing is promised. */
function botCheckMessage({ kind, site = 'youtube', engineUpdate, signIn, askedAt }: Failure) {
  const name = SITES[site]
  return [
    askedAt !== undefined &&
      `That was ${dateInSentence(askedAt)}. Grabmux has not asked ${name} again since then, because more requests can make it last longer.`,
    signIn === 'not-accepted' &&
      `${name} did not accept the saved sign-in, which may have expired.`,
    explain(kind, site).message,
    signIn === 'none' &&
      `You can also use a sign-in. ${name} may ban an account that is used this way, so take a spare one and never your main one.`,
    // An update rarely changes the bot check.
    engineUpdate === 'available' &&
      'Settings also has a download engine update, which may not help here.',
    'None of this is sure to help.',
  ]
    .filter((text) => text !== false)
    .join('\n')
}

/** The message for one failure, with what is known about engine updates. */
export function failureMessage(failure: Failure): string {
  const { kind, site, engineUpdate, signIn } = failure
  if (kind === 'bot-check') return botCheckMessage(failure)
  const { message } = explain(kind, site)
  if (kind === 'story' && signIn === 'not-accepted') {
    return 'Grabmux asked for it with your sign-in. The story may have ended, its account may be private, or the sign-in may have expired.'
  }
  if (signIn === 'not-accepted') {
    return `${SITES[site ?? 'youtube']} did not accept the saved sign-in, which may have expired. ${message}`
  }
  return kind === 'extraction' && engineUpdate
    ? `${message} ${ENGINE_UPDATE[engineUpdate]}`
    : message
}
