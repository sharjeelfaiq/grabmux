// The monthly look at every site (GM-208): tries two links of each with the code of the app.
// docs/maintenance.md says what to do with each result. It is never automatic, because it asks the
// sites, and they refuse the computers of GitHub.
import type { FailureKind } from '@shared/facts/problems/failures'
import { SITE_IDS, SITES, siteOf } from '@shared/facts/sites/sites'
import { tryLinks, type Trial, type Tried } from './trial'

/** Longer than this for the details is worth a look. A person would think that nothing happens. */
const SLOW_SECONDS = 30

const RESULTS: Partial<Record<FailureKind, string>> = {
  'sign-in': 'sign-in needed',
  'bot-check': 'sign-in needed',
  'age-check': 'sign-in needed',
  'rate-limit': 'too many requests',
  network: 'no connection',
  removed: 'choose another link',
  private: 'choose another link',
  unavailable: 'choose another link',
  region: 'choose another link',
  elsewhere: 'choose another link',
  password: 'choose another link',
  drm: 'choose another link',
}

export function resultOf({ megabytes, seconds, kind }: Trial): string {
  if (megabytes !== null) return (seconds ?? 0) > SLOW_SECONDS ? 'slow' : 'works'
  // Whatever Grabmux does not expect means that the site is no longer as it was.
  return (kind && RESULTS[kind]) ?? 'changed'
}

/** One line for each site that Grabmux knows, also for one without a link. */
export function table(tried: readonly Tried[]): string {
  const width = Math.max(...Object.values(SITES).map((name) => name.length)) + 2
  return SITE_IDS.map((site) => {
    const trials = tried.filter(({ videoId }) => siteOf(videoId) === site)
    const facts = trials.map(({ trial }) =>
      [resultOf(trial), trial.kind && `(${trial.kind})`].filter(Boolean).join(' '),
    )
    return `${SITES[site].padEnd(width)}${facts.join(', ') || 'not tried'}`
  }).join('\n')
}

export const main = (root: string): Promise<void> =>
  tryLinks(root, {
    name: 'check-sites',
    question: 'Paste two links of each site, one on each line. Only of videos that you may save.',
    pauseSeconds: 20,
    describe: table,
  })
