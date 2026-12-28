import { z } from 'zod'
import { isPreview } from './version'

/** Where a program is officially published. */
export interface Source {
  repo: string
  /** The file for this system. */
  asset: string
}

const PREVIEWS = 'yt-dlp/yt-dlp-nightly-builds'
/** Where yt-dlp itself publishes what it builds between two stable versions. */
export const previewOf = ({ asset }: Source): Source => ({ repo: PREVIEWS, asset })

export interface Release {
  version: string
  url: string
  bytes: number
  sha256: string
  /** In milliseconds, if GitHub says so. */
  publishedAt?: number
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

/** The files of a release on GitHub. */
export const releaseFiles = z.array(
  z.object({
    name: z.string(),
    size: z.number().int().positive(),
    digest: z.string().nullish(),
    browser_download_url: z.string(),
  }),
)

/** One file of a release with its checksum, if GitHub names both and it is at this address. */
export function verifiedFile(
  files: z.infer<typeof releaseFiles>,
  name: string,
  url: string,
): Omit<Release, 'version'> | undefined {
  const file = files.find((candidate) => candidate.name === name)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file?.digest ?? '')?.[1]
  if (!file || !sha256 || file.browser_download_url !== url) return undefined
  return { url, bytes: file.size, sha256 }
}

const releaseSchema = z.object({
  tag_name: z.string().regex(/^v?\d+(\.\d+)+$/),
  draft: z.literal(false),
  prerelease: z.literal(false),
  published_at: z.string().nullish(),
  assets: releaseFiles,
})

/** Asks GitHub for the newest release at this address. Throws if there is no usable answer. */
export async function latestRelease({ repo, asset }: Source, fetch: Fetch): Promise<Release> {
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Grabmux' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${repo}`)
  const release = releaseSchema.parse(await response.json())

  const url = `https://github.com/${repo}/releases/download/${release.tag_name}/${asset}`
  const file = verifiedFile(release.assets, asset, url)
  if (!file) throw new Error(`The newest release of ${repo} has no usable file`)
  const version = release.tag_name.replace(/^v/, '')
  if (isPreview(version) !== (repo === PREVIEWS)) {
    throw new Error(`${version} is not the kind of version that ${repo} publishes`)
  }
  const publishedAt = Date.parse(release.published_at ?? '')
  return { version, ...file, ...(!Number.isNaN(publishedAt) && { publishedAt }) }
}
