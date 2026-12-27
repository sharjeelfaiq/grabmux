import { z } from 'zod'
import { readReleases, type Releases } from '../src/lib/releases.ts'

const PROJECT = 'https://github.com/sharjeelfaiq/grabmux/releases/'
const API = 'https://api.github.com/repos/sharjeelfaiq/grabmux/releases'
/** Each build writes its versions there, for a later build that GitHub refuses. */
const ONLINE = 'https://grabmux.app/releases.json'
const ATTEMPTS = 4

export type DatedReleases = Releases & { countedOn: string }

const version = z.string().regex(/^\d+\.\d+\.\d+$/)
const link = z.string().startsWith(PROJECT)
const fileSchema = z.object({
  version,
  publishedAt: z.iso.datetime(),
  page: link,
  name: z.string(),
  url: link,
  bytes: z.int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
})
const onlineSchema: z.ZodType<DatedReleases> = z.object({
  newest: fileSchema,
  android: fileSchema.nullable(),
  versions: z.array(
    z.object({
      system: z.enum(['Windows', 'Android']),
      version,
      publishedAt: z.iso.datetime(),
      page: link,
      notes: z.string(),
    }),
  ),
  downloads: z.int().nullable(),
  countedOn: z.iso.date(),
})

/** GitHub is busy, cannot be reached, or has had too many questions from this address. */
class NoAnswer extends Error {}
const isPassing = (status: number) => status === 403 || status === 429 || status >= 500

interface Ways {
  ask?: (address: string, init?: RequestInit) => Promise<Response>
  wait?: (seconds: number) => Promise<unknown>
}

/**
 * The published versions. GitHub allows only 60 questions an hour from one address, and Vercel builds
 * at addresses that it shares with many others. A build that is refused takes the versions of the
 * website that is online, so it never shows older ones than before. An answer that is wrong still
 * stops the build.
 */
export async function askForReleases(today: string, ways: Ways = {}): Promise<DatedReleases> {
  const ask = ways.ask ?? fetch
  const wait =
    ways.wait ?? ((seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)))
  const token = process.env.GITHUB_TOKEN
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'grabmux-website',
    ...(token && { authorization: `Bearer ${token}` }),
  }
  const askGitHub = async (address: string): Promise<unknown> => {
    for (let attempt = 1; ; attempt++) {
      const answer = await ask(address, { headers }).catch((error: unknown) => error as Error)
      if (answer instanceof Response && answer.ok) return answer.json()
      const reason = answer instanceof Response ? `status ${answer.status}` : answer.message
      const text = `GitHub did not answer ${address}: ${reason}`
      if (answer instanceof Response && !isPassing(answer.status)) throw new Error(text)
      if (attempt === ATTEMPTS) throw new NoAnswer(text)
      await wait(attempt * 3)
    }
  }
  try {
    const latest = await askGitHub(`${API}/latest`)
    const all = await askGitHub(`${API}?per_page=100`)
    return { ...readReleases({ latest, all }), countedOn: today }
  } catch (error) {
    if (!(error instanceof NoAnswer)) throw error
    const online = await ask(ONLINE)
      .then((answer) => (answer.ok ? (answer.json() as unknown) : null))
      .catch(() => null)
    const found = onlineSchema.safeParse(online)
    if (!found.success) throw error
    console.warn(`${error.message}. The versions are those of the website that is online.`)
    return found.data
  }
}
