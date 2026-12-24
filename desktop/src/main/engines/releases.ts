import { z } from 'zod'
import type { UpdatableEngine } from './store'

/** Where each program is officially published. Updates come from nowhere else. */
export const RELEASES: Record<UpdatableEngine, { repo: string; asset: string }> = {
  'yt-dlp': { repo: 'yt-dlp/yt-dlp', asset: 'yt-dlp.exe' },
  deno: { repo: 'denoland/deno', asset: 'deno-x86_64-pc-windows-msvc.zip' },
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
export async function latestRelease(name: UpdatableEngine, fetch: Fetch): Promise<Release> {
  const { repo, asset } = RELEASES[name]
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Grabmux' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${name}`)
  const release = releaseSchema.parse(await response.json())

  const file = release.assets.find((candidate) => candidate.name === asset)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file?.digest ?? '')?.[1]
  const url = `https://github.com/${repo}/releases/download/${release.tag_name}/${asset}`
  if (!file || !sha256 || file.browser_download_url !== url) {
    throw new Error(`The newest ${name} release has no usable Windows file`)
  }
  return { version: release.tag_name.replace(/^v/, ''), url, bytes: file.size, sha256 }
}
