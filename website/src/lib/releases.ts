import { compareVersions } from '../../../shared/src/backend/engines/version.ts'
import { androidVersion } from '../../../shared/src/facts/app/release-tags.ts'
import { z } from 'zod'
import { countDownloads, totalOf } from './downloads.ts'

/**
 * The first version that has the design of GM-139, saves from TikTok, Facebook and Instagram and
 * understands the address of "Open in Grabmux". Until it is published, the pages show and name what
 * the version before it has. Change the number if the version gets another one.
 */
const SITES_SINCE = '1.6.0'
export const isSinceSites = (version: string) => compareVersions(version, SITES_SINCE) >= 0

export const isFrom = (version: string, since: string) => compareVersions(version, since) >= 0

/**
 * The first Android version with more sites than TikTok, Facebook, Instagram and YouTube. Windows
 * gets them with SITES_SINCE.
 */
const MORE_SITES_SINCE = '1.1.0'
export const isSinceMoreSites = (androidVersion: string) =>
  compareVersions(androidVersion, MORE_SITES_SINCE) >= 0

/** The first Windows version with the shorter messages of GM-347. Change the number if it gets another one. */
const NEW_TEXTS_SINCE = '1.7.0'
export const isSinceNewTexts = (version: string) => compareVersions(version, NEW_TEXTS_SINCE) >= 0

/** What the website needs from GitHub's answer. Everything else in it is ignored. */
const PROJECT = 'https://github.com/sharjeelfaiq/grabmux'

const assetSchema = z.object({
  name: z.string(),
  size: z.int().positive(),
  digest: z.string().nullable().optional(),
  download_count: z.int().optional().catch(undefined),
  browser_download_url: z.string(),
})
const releaseSchema = z.object({
  tag_name: z.string().regex(/^(android-)?\d+\.\d+\.\d+$/),
  draft: z.boolean(),
  prerelease: z.boolean(),
  published_at: z.iso.datetime().nullable(),
  html_url: z.string().startsWith(`${PROJECT}/releases/`),
  body: z.string().nullable(),
  assets: z.array(assetSchema),
})
type Release = z.infer<typeof releaseSchema>
const answersSchema = z.object({ latest: releaseSchema, all: z.array(releaseSchema) })

/** A file that people download: the Windows installer or the Android app. */
export interface AppFile {
  version: string
  publishedAt: string
  page: string
  name: string
  url: string
  bytes: number
  sha256: string
}
export interface PublishedVersion {
  system: 'Windows' | 'Android'
  version: string
  publishedAt: string
  page: string
  notes: string
}
export interface Releases {
  newest: AppFile
  /** Null until the first Android version is published. The pages then speak only of Windows. */
  android: AppFile | null
  versions: PublishedVersion[]
  /** Null if GitHub did not say it. The pages are then built without the number. */
  downloads: number | null
}

const isPublished = ({ draft, prerelease, published_at }: Release) =>
  !draft && !prerelease && published_at !== null

/** Throws when the newest version cannot be offered, so that a build stops instead of guessing. */
export function readReleases(answers: unknown): Releases {
  const { latest, all } = answersSchema.parse(answers)
  if (androidVersion(latest.tag_name)) {
    throw new Error(`${latest.tag_name} is marked as the latest release, which must be for Windows`)
  }
  const published = all.filter(isPublished)
  const [android] = published
    .filter(({ tag_name }) => androidVersion(tag_name))
    .sort((a, b) => compareVersions(androidVersion(b.tag_name)!, androidVersion(a.tag_name)!))
  const versions = published
    .map(({ tag_name, published_at, html_url, body }) => {
      const forAndroid = androidVersion(tag_name)
      const version = forAndroid ?? tag_name
      return {
        system: forAndroid ? ('Android' as const) : ('Windows' as const),
        version,
        publishedAt: published_at!,
        page: html_url,
        notes: whatIsNew(body ?? '', version),
      }
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  const counts = countDownloads(all)
  return {
    downloads: counts && totalOf(counts),
    newest: appFile(latest, latest.tag_name, `Grabmux-Setup-${latest.tag_name}.exe`),
    android: android ? androidFile(android) : null,
    versions,
  }
}

function androidFile(release: Release): AppFile {
  const version = androidVersion(release.tag_name)!
  return appFile(release, version, `Grabmux-${version}.apk`)
}

function appFile(release: Release, version: string, name: string): AppFile {
  if (!isPublished(release)) throw new Error(`${release.tag_name} is not a published version`)
  const file = release.assets.find((asset) => asset.name === name)
  if (!file) throw new Error(`Version ${release.tag_name} has no ${name}`)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file.digest ?? '')?.[1]
  if (!sha256) throw new Error(`${name} has no SHA-256 checksum`)
  const url = `${PROJECT}/releases/download/${release.tag_name}/${name}`
  if (file.browser_download_url !== url) throw new Error(`${name} has an unexpected address`)
  return {
    version,
    publishedAt: release.published_at!,
    page: release.html_url,
    name,
    url,
    bytes: file.size,
    sha256,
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
