/**
 * The question and its version. Whoever said yes to an older version is asked anew, and nothing is sent before that.
 * So the number goes up when more is sent than the question and the list say.
 */
export const QUESTION = {
  version: 1,
  /** So many videos are saved before it comes. */
  after: 3,
  text: 'Can we see where Grabmux is hard to use? If you say yes, Grabmux sends which buttons you press and where you stop. It never sends your videos, links, searches or names. PostHog keeps this in Germany for one year.',
  yes: 'Yes, share',
  no: 'No thanks',
} as const

export const SHARE_USE = {
  name: 'Share how I use Grabmux',
  note: 'Grabmux sends which buttons you press and where you stop. It never sends your videos, links, searches or names. PostHog keeps this in Germany for one year. You can switch it off at any time, and nothing more is sent from then on.',
} as const

export const SEE_ALL = 'See exactly what is sent'
