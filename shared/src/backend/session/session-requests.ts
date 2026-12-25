import type { SessionReply } from '@shared/api'
import type { Site } from '@shared/sites'
import type { BackendOptions } from '../options'

type SessionOptions = Pick<BackendOptions, 'sessions'>

export const sessionState = async ({ sessions }: SessionOptions): Promise<SessionReply> => ({
  saved: await sessions.saved(),
  isAdded: false,
  problem: null,
})

/** The user chooses the file with the sign-in. Its content never reaches the page. */
export async function addSession(
  { sessions, pickSessionFile }: SessionOptions & Pick<BackendOptions, 'pickSessionFile'>,
  site: Site,
): Promise<SessionReply> {
  const file = await pickSessionFile()
  const problem = file ? await sessions.of(site).add(file) : null
  const isAdded = file !== null && problem === null
  return { saved: await sessions.saved(), isAdded, problem }
}

export async function deleteSession(options: SessionOptions, site: Site): Promise<SessionReply> {
  await options.sessions.of(site).delete()
  return sessionState(options)
}
