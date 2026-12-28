import type { Updater } from '@shared/backend/app/app-updates'
import { releaseFiles, verifiedFile, type Release } from '@shared/backend/engines/releases'
import { compareVersions } from '@shared/backend/engines/version'
import { androidVersion } from '@shared/facts/app/release-tags'
import { join } from 'node:path'
import { mkdir, rm } from 'node:fs/promises'
import { z } from 'zod'
import engine from '../../modules/grabmux-engine'

const REPO = 'sharjeelfaiq/grabmux'

const releasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    draft: z.boolean(),
    prerelease: z.boolean(),
    assets: releaseFiles,
  }),
)

/** The newest Android version among the releases. Those for Windows have other names. */
export function newestApp(answer: unknown): Release | null {
  const found = releasesSchema.parse(answer).flatMap((release) => {
    const version = androidVersion(release.tag_name)
    if (!version || release.draft || release.prerelease) return []
    const name = `Grabmux-${version}.apk`
    const url = `https://github.com/${REPO}/releases/download/${release.tag_name}/${name}`
    const file = verifiedFile(release.assets, name, url)
    return file ? [{ version, ...file }] : []
  })
  return found.sort((a, b) => compareVersions(b.version, a.version))[0] ?? null
}

/** How it reaches GitHub. Tests on the emulator have a server of their own instead. */
export interface Web {
  fetch: (url: string, init?: RequestInit) => Promise<Response>
  /** Answers with the checksum of what arrived. */
  download: (url: string, target: string, maxBytes: number) => Promise<string>
}
const WEB: Web = {
  fetch: (url, init) => fetch(url, init),
  download: (url, target, maxBytes) => engine.download(url, target, maxBytes),
}

/**
 * Finds a newer version of Grabmux on GitHub and hands it to Android, which asks the user and
 * accepts only a file with the signature of the installed app.
 */
export function createUpdater(installed: string, isRelease: boolean, web = WEB): Updater {
  const folder = join(engine.folders().cache, 'app-update')
  const file = join(folder, 'grabmux.apk')
  let newest: Release | null = null
  let onPercent: (progress: { percent: number }) => void = () => undefined
  engine.addListener('onDownloadBytes', ({ target, bytes }) => {
    if (target === file && newest) onPercent({ percent: (bytes / newest.bytes) * 100 })
  })
  return {
    on: (_event, listener) => (onPercent = listener),
    checkForUpdates: async () => {
      // A test version is another app, which the real one cannot replace.
      if (!isRelease) return null
      const response = await web.fetch(
        `https://api.github.com/repos/${REPO}/releases?per_page=50`,
        {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Grabmux' },
        },
      )
      if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
      newest = newestApp(await response.json())
      if (!newest) return null
      return {
        isUpdateAvailable: compareVersions(newest.version, installed) > 0,
        updateInfo: { version: newest.version },
      }
    },
    downloadUpdate: async () => {
      if (!newest) throw new Error('There is no new version')
      await rm(folder, { recursive: true, force: true })
      await mkdir(folder, { recursive: true })
      const sum = await web.download(newest.url, file, newest.bytes)
      if (sum !== newest.sha256) {
        await rm(folder, { recursive: true, force: true })
        throw new Error('The new version does not match its published checksum')
      }
    },
    quitAndInstall: () => void engine.install(file).catch(() => undefined),
  }
}
