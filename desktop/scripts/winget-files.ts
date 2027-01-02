import { z } from 'zod'
import { APP_NAME } from '../../shared/src/app-info.ts'
import project from '../package.json' with { type: 'json' }

/** The name under which people install it: winget install SharjeelFaiq.Grabmux */
const PACKAGE_ID = `SharjeelFaiq.${APP_NAME}`
/**
 * The installer's own entry in Windows' list of apps. winget finds an installed Grabmux by it, also
 * after Grabmux updated itself. electron-builder makes it from appId, so both never change.
 */
export const PRODUCT_CODE = '757df3df-2f09-5b0e-bf13-c07b135d79b0'
export const REPOSITORY = 'https://github.com/sharjeelfaiq/grabmux'

/** docs/maintenance.md says what to do when Microsoft brings a newer one. */
const FORMAT = '1.12.0'
const LOCALE = 'en-US'

const DESCRIPTION = [
  `${APP_NAME} is a free app for Windows 11 (64-bit). You paste the link of a public video from YouTube, TikTok, Facebook, Instagram or another supported site, choose a quality, and it saves the file to your PC at up to the best quality the site offers for that video.`,
  'It runs on your computer. There is no Grabmux server and no account. Nothing is converted unless you choose something that needs it, such as MP3.',
  "Download only videos you own or have permission to save. YouTube's terms generally prohibit downloading without permission, the other sites have rules of their own, and copyright still applies.",
  `${APP_NAME} is an independent project. It is not made, approved or sponsored by YouTube, Google or any other site.`,
]

/** What GitHub says about a published release. Everything else in its answer is ignored. */
const releaseSchema = z.object({
  tag_name: z.string().regex(/^\d+\.\d+\.\d+$/, 'This is not a Windows version'),
  draft: z.literal(false),
  prerelease: z.literal(false),
  published_at: z.iso.datetime(),
  assets: z.array(
    z.object({ name: z.string(), digest: z.string().nullish(), browser_download_url: z.string() }),
  ),
})

/** Makes the three files that describe one published version to winget, by name. */
export function wingetFiles(answer: unknown): Record<string, string> {
  const { tag_name: version, published_at, assets } = releaseSchema.parse(answer)
  const name = `${APP_NAME}-Setup-${version}.exe`
  const url = `${REPOSITORY}/releases/download/${version}/${name}`
  const file = assets.find((asset) => asset.name === name)
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file?.digest ?? '')?.[1]
  if (!sha256 || file?.browser_download_url !== url) {
    throw new Error(`Version ${version} has no usable installer`)
  }

  const manifest = (type: string, lines: string[]) =>
    [
      `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.${FORMAT}.schema.json`,
      '',
      `PackageIdentifier: ${PACKAGE_ID}`,
      `PackageVersion: ${version}`,
      ...lines,
      `ManifestType: ${type}`,
      `ManifestVersion: ${FORMAT}`,
      '',
    ].join('\n')

  return {
    [`${PACKAGE_ID}.yaml`]: manifest('version', [`DefaultLocale: ${LOCALE}`]),
    [`${PACKAGE_ID}.installer.yaml`]: manifest('installer', [
      'Platform:',
      '  - Windows.Desktop',
      'MinimumOSVersion: 10.0.22000.0',
      // winget knows how to run this kind without questions: with /S.
      'InstallerType: nullsoft',
      'Scope: user',
      'InstallModes:',
      '  - interactive',
      '  - silent',
      '  - silentWithProgress',
      'UpgradeBehavior: install',
      'Protocols:',
      '  - grabmux',
      `ProductCode: ${PRODUCT_CODE}`,
      `ReleaseDate: ${published_at.slice(0, 10)}`,
      'Installers:',
      '  - Architecture: x64',
      `    InstallerUrl: ${url}`,
      `    InstallerSha256: ${sha256.toUpperCase()}`,
    ]),
    [`${PACKAGE_ID}.locale.${LOCALE}.yaml`]: manifest('defaultLocale', [
      `PackageLocale: ${LOCALE}`,
      `Publisher: ${project.author}`,
      `PublisherUrl: ${REPOSITORY.slice(0, REPOSITORY.lastIndexOf('/'))}`,
      `PublisherSupportUrl: ${REPOSITORY}/issues`,
      `PackageName: ${APP_NAME}`,
      'PackageUrl: https://grabmux.app',
      'PrivacyUrl: https://grabmux.app/privacy',
      `License: ${project.license}`,
      `LicenseUrl: ${REPOSITORY}/blob/${version}/LICENSE`,
      `Copyright: Copyright (C) 2026 ${project.author}`,
      `ShortDescription: ${project.description}.`,
      'Description: |-',
      ...DESCRIPTION.map((line) => `  ${line}`),
      'Tags:',
      ...['ffmpeg', 'subtitles', 'video', 'video-downloader', 'yt-dlp'].map((tag) => `  - ${tag}`),
      `ReleaseNotesUrl: ${REPOSITORY}/releases/tag/${version}`,
    ]),
  }
}
