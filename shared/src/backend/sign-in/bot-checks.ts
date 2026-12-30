import type { Failure } from '@shared/facts/problems/failures'
import type { Site } from '@shared/facts/sites/sites'
import type { BackendOptions } from '@shared/backend/options'

/** After a day the site has probably forgotten it, and nobody has to be warned any more. */
const WARN_FOR_MS = 24 * 60 * 60 * 1000

type Options = Pick<BackendOptions, 'settings'>

/** Remembers that a site asked for proof, also after a restart. Answers with what the page shows. */
export async function noteBotCheck(
  { settings, sessions }: Options & Pick<BackendOptions, 'sessions'>,
  failure: Failure,
): Promise<Failure> {
  const { site = 'youtube' } = failure
  const canSignIn = site === 'youtube' && !(await sessions.saved()).includes(site)
  const signIn = canSignIn ? ('none' as const) : undefined
  settings.botChecks = { ...settings.botChecks, [site]: { at: Date.now(), signIn } }
  return { ...failure, ...(signIn && { signIn }) }
}

/** What to show before this site is asked again. The user decides whether that happens. */
export function earlierBotCheck({ settings }: Options, site: Site): Failure | undefined {
  const known = settings.botChecks[site]
  // The clock of the system can be set back.
  if (!known || Math.abs(Date.now() - known.at) > WARN_FOR_MS) return undefined
  const { at, signIn } = known
  return { kind: 'bot-check', site, log: null, askedAt: at, ...(signIn && { signIn }) }
}

/** The site has answered again, the user has added a sign-in, or wants to try it anyway. */
export function forgetBotCheck({ settings }: Options, site: Site): void {
  const { [site]: known, ...others } = settings.botChecks
  if (known) settings.botChecks = others
}
