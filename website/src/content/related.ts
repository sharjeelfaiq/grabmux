import type { FailureKind } from '@app/facts/problems/failures'
import { PROBLEMS, textOf } from '@/content/problems'

/** The names are the headings of these pages. */
const MAIN_PAGES = {
  '/sites': 'Which sites work',
  '/reliability': 'Test results',
  '/releases': 'Release notes',
  '/privacy': 'Privacy',
  '/terms': 'Terms',
} as const

/**
 * What a reader of a message may look for next: messages that are easily mixed up with it, or that come
 * before or after it, and at the end a page that says more. A missing message stops the type check.
 */
const RELATED: Record<FailureKind, (FailureKind | keyof typeof MAIN_PAGES)[]> = {
  private: ['not-public', 'members-only', '/terms'],
  removed: ['unavailable', 'private'],
  unavailable: ['removed', 'region', 'private'],
  'refused-site': ['drm', 'elsewhere', '/sites'],
  'home-address': ['proxy', 'elsewhere'],
  'not-public': ['private', 'sign-in', '/privacy'],
  withheld: ['unavailable', 'refused', '/sites'],
  'members-only': ['purchase', 'private', '/terms'],
  purchase: ['members-only', 'preview', 'drm'],
  preview: ['purchase', 'refused-site'],
  password: ['wrong-password', 'private'],
  'wrong-password': ['password', 'private'],
  region: ['unavailable', 'withheld'],
  live: ['not-live', 'upcoming'],
  'not-live': ['upcoming', 'live'],
  upcoming: ['live', 'not-live'],
  drm: ['purchase', 'preview', '/terms'],
  'age-check': ['sign-in', 'not-public'],
  'sign-in': ['bot-check', 'age-check', '/privacy'],
  story: ['sign-in', 'no-video', '/sites'],
  'story-ended': ['story', 'removed'],
  'account-check': ['sign-in', 'bot-check'],
  'no-video': ['elsewhere', 'no-files', 'story'],
  elsewhere: ['no-video', 'home-address', '/sites'],
  'no-files': ['no-video', 'unavailable'],
  'bot-check': ['rate-limit', 'sign-in', '/reliability'],
  'rate-limit': ['bot-check', 'network', '/reliability'],
  network: ['proxy', 'rate-limit'],
  server: ['network', 'stuck'],
  stuck: ['network', 'server'],
  proxy: ['proxy-kind', 'network'],
  'proxy-kind': ['proxy', 'home-address'],
  refused: ['extraction', 'bot-check', '/releases'],
  extraction: ['engine', 'refused', '/releases'],
  'disk-full': ['folder', 'merge'],
  'file-too-large': ['disk-full', 'folder'],
  folder: ['disk-full', 'check'],
  merge: ['check', 'disk-full'],
  check: ['merge', 'folder'],
  engine: ['extraction', 'unknown'],
  unknown: ['engine', 'extraction'],
}

/** Only pages that the published versions have. */
export const relatedTo = (problem: FailureKind): { name: string; path: string }[] =>
  RELATED[problem].flatMap((other) => {
    if (other in MAIN_PAGES)
      return [{ name: MAIN_PAGES[other as keyof typeof MAIN_PAGES], path: other }]
    const kind = other as FailureKind
    return PROBLEMS.includes(kind) ? [{ name: textOf(kind).title, path: `/help/${kind}` }] : []
  })
