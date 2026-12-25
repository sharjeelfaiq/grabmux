import type { SessionReply } from '@shared/api'
import type { BackendOptions } from '../options'
import type { SessionStore } from './session-store'

export const sessionState = async (session: SessionStore): Promise<SessionReply> => ({
  isSaved: await session.isSaved(),
  isAdded: false,
  problem: null,
})

/** The user chooses the file with the sign-in. Its content never reaches the page. */
export async function addSession({
  session,
  pickSessionFile,
}: Pick<BackendOptions, 'session' | 'pickSessionFile'>): Promise<SessionReply> {
  const file = await pickSessionFile()
  const problem = file ? await session.add(file) : null
  const isAdded = file !== null && problem === null
  return { isSaved: await session.isSaved(), isAdded, problem }
}

export async function deleteSession(session: SessionStore): Promise<SessionReply> {
  await session.delete()
  return sessionState(session)
}
