import { SessionStore } from '@shared/backend/session/session-store'
import { join } from 'node:path'
import engine from '../../modules/grabmux-engine'

const COOKIES = `# Netscape HTTP Cookie File
.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tmade-up-value
`

/** Saves a made-up sign-in, or says in Android's log whether the saved one can still be read. */
export async function useMadeUpSignIn(): Promise<void> {
  const { files } = engine.folders()
  const session = new SessionStore(join(files, 'youtube-session'), {
    write: (file, text) => engine.writeSecret(file, text),
    read: (file) => engine.readSecret(file),
  })
  if (!(await session.isSaved())) {
    const file = join(files, 'made-up-cookies.txt')
    await engine.writeText(file, COOKIES, false)
    const problem = await session.add(file)
    await engine.remove(file)
    console.log(`MADE-UP SIGN-IN: ${problem ?? 'saved'}`)
    return
  }
  const isReadable = await session.use(async (file) =>
    file ? (await engine.readText(file)).includes('made-up-value') : false,
  )
  console.log(`MADE-UP SIGN-IN: ${isReadable ? 'still there' : 'lost'}`)
}
