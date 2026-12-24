import { z } from 'zod'

/** Where a program is officially published. */
export interface Source {
  repo: string
  /** The file for this system. */
  asset: string
}

export interface Release {
  version: string
  url: string
  bytes: number
  sha256: string
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

const releaseSchema = z.object({
  tag_name: z.string().regex(/^v?\d+(\.\d+)+$/),
  draft: z.literal(false),
  prerelease: z.literal(false),
  assets: z.array(
    z.object({
      name: z.string(),
      size: z.number().int().positive(),
      digest: z.string().nullish(),
      browser_download_url: z.string(),
    }),
  ),
})

/** Asks GitHub for the newest stable release. Throws if there is no usable answer. */
export async function latestRelease({ repo, asset }: Source, fetch: Fetch): Promise<Release> {
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Grabmux' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${repo}`)
  const release = releaseSchema.parse(await response.json())

  const file = release.assets.find((candidate) => candidate.name === asset)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file?.digest ?? '')?.[1]
  const url = `https://github.com/${repo}/releases/download/${release.tag_name}/${asset}`
  if (!file || !sha256 || file.browser_download_url !== url) {
    throw new Error(`The newest release of ${repo} has no usable file`)
  }
  return { version: release.tag_name.replace(/^v/, ''), url, bytes: file.size, sha256 }
}
