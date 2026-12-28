import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { UUID } from 'builder-util-runtime'
import { describe, expect, it } from 'vitest'
import { APP_ID } from '@shared/app-info'
import { PRODUCT_CODE, wingetFiles } from '../../../scripts/winget-files'

const sum = 'ab'.repeat(32)
const release = (version: string, changes: object = {}) => ({
  tag_name: version,
  draft: false,
  prerelease: false,
  published_at: '2027-01-02T23:01:09Z',
  assets: [
    { name: 'latest.yml', digest: null, browser_download_url: 'https://example.com' },
    {
      name: `Grabmux-Setup-${version}.exe`,
      digest: `sha256:${sum}`,
      browser_download_url: `https://github.com/sharjeelfaiq/grabmux/releases/download/${version}/Grabmux-Setup-${version}.exe`,
    },
  ],
  ...changes,
})

describe('the files for winget', () => {
  it('describe the published installer', () => {
    const files = wingetFiles(release('1.6.0'))
    expect(Object.keys(files)).toEqual([
      'SharjeelFaiq.Grabmux.yaml',
      'SharjeelFaiq.Grabmux.installer.yaml',
      'SharjeelFaiq.Grabmux.locale.en-US.yaml',
    ])
    for (const text of Object.values(files)) {
      expect(text).toContain('PackageIdentifier: SharjeelFaiq.Grabmux\nPackageVersion: 1.6.0\n')
      expect(text).toMatch(/\nManifestVersion: \d+\.\d+\.\d+\n$/)
    }
    const installer = files['SharjeelFaiq.Grabmux.installer.yaml']
    expect(installer).toContain(
      'InstallerUrl: https://github.com/sharjeelfaiq/grabmux/releases/download/1.6.0/Grabmux-Setup-1.6.0.exe\n',
    )
    expect(installer).toContain(`InstallerSha256: ${sum.toUpperCase()}\n`)
    expect(installer).toContain('ReleaseDate: 2027-01-02\n')
    expect(installer).toContain('Scope: user\n')
    const texts = files['SharjeelFaiq.Grabmux.locale.en-US.yaml']
    expect(texts).toContain('License: GPL-3.0-or-later\n')
    expect(texts).toContain('Download only videos you own or have permission to save.')
  })

  it('name the entry that the installer makes in the list of apps', () => {
    // How electron-builder makes the name of the entry, in its NsisTarget.
    const space = UUID.parse('50e065bc-3134-11e6-9bab-38c9862bdaf3')
    expect(PRODUCT_CODE).toBe(UUID.v5(APP_ID, space))
  })

  it.each([
    ['an Android version', { tag_name: 'android-1.0.0' }],
    ['a draft', { draft: true }],
    ['a preview', { prerelease: true }],
    ['a release without an installer', { assets: [] }],
    [
      'an installer without a checksum',
      { assets: release('1.6.0').assets.map((asset) => ({ ...asset, digest: null })) },
    ],
    [
      'an installer from another address',
      {
        assets: release('1.6.0').assets.map((asset) => ({
          ...asset,
          browser_download_url: `https://example.com/${asset.name}`,
        })),
      },
    ],
  ])('are not made for %s', (_name, changes) => {
    expect(() => wingetFiles(release('1.6.0', changes))).toThrow()
  })

  it('in the project come from the script', () => {
    const folder = join(import.meta.dirname, '../../../winget')
    const saved = Object.fromEntries(
      readdirSync(folder).map((name) => [
        name,
        readFileSync(join(folder, name), 'utf8').replaceAll('\r\n', '\n'),
      ]),
    )
    const installer = saved['SharjeelFaiq.Grabmux.installer.yaml'] ?? ''
    const read = (field: string) => new RegExp(`${field}: (\\S+)`).exec(installer)?.[1] ?? ''
    const version = read('PackageVersion')
    const answer = release(version, { published_at: `${read('ReleaseDate')}T00:00:00Z` })
    answer.assets[1]!.digest = `sha256:${read('InstallerSha256').toLowerCase()}`
    expect(saved).toEqual(wingetFiles(answer))
  })
})
