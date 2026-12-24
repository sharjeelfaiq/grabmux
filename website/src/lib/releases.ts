import { androidVersion } from '../../../shared/src/release-tags.ts'
import { z } from 'zod'

/** What the website needs from GitHub's answer. Everything else in it is ignored. */
const PROJECT = 'https://github.com/sharjeelfaiq/grabmux'

const assetSchema = z.object({
  name: z.string(),
  size: z.int().positive(),
  digest: z.string().nullable().optional(),
  browser_download_url: z.string(),
})
const releaseSchema = z.object({
  tag_name: z.string().regex(/^\d+\.\d+\.\d+$/),
  draft: z.boolean(),
  prerelease: z.boolean(),
  published_at: z.iso.datetime().nullable(),
  html_url: z.string().startsWith(`${PROJECT}/releases/`),
  body: z.string().nullable(),
  assets: z.array(assetSchema),
})
/** The Android app is published in the same place. Its versions are not for this page. */
const isForAndroid = (release: unknown): boolean =>
  androidVersion(String((release as { tag_name?: unknown } | null)?.tag_name)) !== undefined
const answersSchema = z.object({
  latest: releaseSchema,
  all: z
    .array(z.unknown())
    .transform((releases) => releases.filter((release) => !isForAndroid(release)))
    .pipe(z.array(releaseSchema)),
})

export interface Installer {
  version: string
  publishedAt: string
  page: string
  name: string
  url: string
  bytes: number
  sha256: string
}
export interface PublishedVersion {
  version: string
  publishedAt: string
  page: string
  notes: string
}
export interface Releases {
  newest: Installer
  versions: PublishedVersion[]
}

/** Throws when the newest version cannot be offered, so that a build stops instead of guessing. */
export function readReleases(answers: unknown): Releases {
  const { latest, all } = answersSchema.parse(answers)
  if (latest.draft || latest.prerelease || !latest.published_at) {
    throw new Error(`${latest.tag_name} is not a published version`)
  }
  const version = latest.tag_name
  const name = `Grabmux-Setup-${version}.exe`
  const installer = latest.assets.find((asset) => asset.name === name)
  if (!installer) throw new Error(`Version ${version} has no ${name}`)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(installer.digest ?? '')?.[1]
  if (!sha256) throw new Error(`${name} has no SHA-256 checksum`)
  const url = `${PROJECT}/releases/download/${version}/${name}`
  if (installer.browser_download_url !== url) throw new Error(`${name} has an unexpected address`)

  const versions = all
    .filter(({ draft, prerelease, published_at }) => !draft && !prerelease && published_at)
    .map(({ tag_name, published_at, html_url, body }) => ({
      version: tag_name,
      publishedAt: published_at!,
      page: html_url,
      notes: whatIsNew(body ?? '', tag_name),
    }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return {
    newest: {
      version,
      publishedAt: latest.published_at,
      page: latest.html_url,
      name,
      url,
      bytes: installer.size,
      sha256,
    },
    versions,
  }
}

/**
 * The notes of a version repeat how to install it and what changed before. Only the part about
 * this version is kept, or for the first one what it does.
 */
function whatIsNew(body: string, version: string): string {
  const parts = body.replace(/\r/g, '').split(/^## /m)
  const part = (title: string) => parts.find((text) => text.split('\n')[0]!.trim() === title)
  const found = part(`New in ${version}`) ?? part('What it does')
  return (found ? found.split('\n').slice(1).join('\n') : body).trim()
}
