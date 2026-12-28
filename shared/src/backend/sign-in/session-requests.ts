import type { SessionReply } from '@shared/api'
import type { SignInSite } from '@shared/facts/sites/sites'
import type { BackendOptions, ChosenFile } from '@shared/backend/options'

type SessionOptions = Pick<BackendOptions, 'sessions'>

export const sessionState = async ({ sessions }: SessionOptions): Promise<SessionReply> => ({
  saved: await sessions.saved(),
  isAdded: false,
  problem: null,
})

/** The user chooses the file with the sign-in. Its content never reaches the page. */
export async function addSession(
  { sessions, pickSessionFile }: SessionOptions & Pick<BackendOptions, 'pickSessionFile'>,
  site: SignInSite,
): Promise<{ reply: SessionReply; file: ChosenFile | null }> {
  const file = await pickSessionFile()
  const problem = file ? await sessions.of(site).add(file.path) : null
  const isAdded = file !== null && problem === null
  const reply = { saved: await sessions.saved(), isAdded, problem }
  return isAdded ? { reply: { ...reply, file: file.name }, file } : { reply, file: null }
}

/** Answers with a problem or null. */
export async function deleteChosenFile(file: ChosenFile | null): Promise<string | null> {
  if (!file || (await file.delete().catch(() => false))) return null
  return `Grabmux could not delete "${file.name}". ${file.byHand}`
}

export async function deleteSession(
  options: SessionOptions,
  site: SignInSite,
): Promise<SessionReply> {
  await options.sessions.of(site).delete()
  return sessionState(options)
}
