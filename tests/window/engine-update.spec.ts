import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication } from '@playwright/test'
import { launchApp, newProfile, projectRoot } from './launch'

// Installs, tests and replaces a real yt-dlp. Only GitHub is replaced.
test.setTimeout(120_000)

const OLD = '2020.01.01'
const vendor = join(projectRoot, 'vendor')
const exe = join(vendor, 'yt-dlp', 'yt-dlp.exe')
const recordOf = (name: string) =>
  JSON.parse(readFileSync(join(vendor, name, 'installed.json'), 'utf8')) as {
    version: string
    files: Record<string, string>
  }
const newest = recordOf('yt-dlp')

let root: string
let links: string[]
test.beforeAll(() => {
  // A copy of the app whose yt-dlp says that it is an old version.
  root = newProfile()
  cpSync(join(projectRoot, 'out'), join(root, 'out'), { recursive: true })
  copyFileSync(join(projectRoot, 'package.json'), join(root, 'package.json'))
  mkdirSync(join(root, 'vendor', 'yt-dlp'), { recursive: true })
  copyFileSync(exe, join(root, 'vendor', 'yt-dlp', 'yt-dlp.exe'))
  const old = JSON.stringify({ ...newest, version: OLD })
  writeFileSync(join(root, 'vendor', 'yt-dlp', 'installed.json'), old)
  links = ['node_modules', 'vendor/deno', 'vendor/ffmpeg']
  for (const name of links) symlinkSync(join(projectRoot, name), join(root, name), 'junction')
})
test.afterAll(() => {
  // The links go first, so that nothing they point to can be deleted.
  for (const name of links) rmdirSync(join(root, name))
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

/** Answers like GitHub, with the real yt-dlp as the newest release. */
function answerAsGitHub(app: ElectronApplication, isDamaged: boolean): Promise<void> {
  const release = (repo: string, tag: string, name: string, size: number, sum: string) => ({
    tag_name: tag,
    draft: false,
    prerelease: false,
    assets: [
      {
        name,
        size,
        digest: `sha256:${sum}`,
        browser_download_url: `https://github.com/${repo}/releases/download/${tag}/${name}`,
      },
    ],
  })
  const sum = isDamaged ? 'a'.repeat(64) : newest.files['yt-dlp.exe']!
  const deno = 'deno-x86_64-pc-windows-msvc.zip'
  const answers = {
    exe,
    ytDlp: release('yt-dlp/yt-dlp', newest.version, 'yt-dlp.exe', statSync(exe).size, sum),
    deno: release('denoland/deno', `v${recordOf('deno').version}`, deno, 1, sum),
  }
  return app.evaluate(({ net }, answers) => {
    const { readFileSync } = process.getBuiltinModule('node:fs')
    net.fetch = (address) => {
      const url = String(address)
      if (url === answers.ytDlp.assets[0]!.browser_download_url) {
        return Promise.resolve(new Response(new Uint8Array(readFileSync(answers.exe))))
      }
      if (!url.startsWith('https://api.github.com/')) throw new Error(`Unexpected address ${url}`)
      return Promise.resolve(Response.json(url.includes('denoland') ? answers.deno : answers.ytDlp))
    }
  }, answers)
}

test('installs a tested engine update, goes back, and refuses a damaged one', async () => {
  const profile = join(root, 'profile')
  const app = await launchApp(profile, [], '', root)
  try {
    const page = await app.firstWindow()
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    const engine = page.getByRole('row', { name: 'yt-dlp' })
    const status = page.locator('dd', { hasText: 'yt-dlp' }).getByRole('status')
    const install = page.getByRole('button', { name: 'Install update' })
    const inUse = () =>
      (
        JSON.parse(readFileSync(join(profile, 'engines', 'active.json'), 'utf8')) as {
          'yt-dlp': string
        }
      )['yt-dlp']
    await expect(engine).toContainText(OLD, { timeout: 30_000 })
    // The check at the start found no internet, and the app still works.
    await expect(status).toContainText('could not check for updates')

    await answerAsGitHub(app, true)
    await page.getByRole('button', { name: 'Check now' }).click()
    await expect(engine).toContainText(`Version ${newest.version} is available`)
    await install.click()
    await expect(status).toContainText(`keeps using version ${OLD}`, { timeout: 30_000 })
    expect(inUse()).toBe(OLD)

    await answerAsGitHub(app, false)
    await page.getByRole('button', { name: 'Check now' }).click()
    await expect(status).toContainText('Last checked')
    await install.click()
    await expect(status).toContainText('Up to date', { timeout: 60_000 })
    await expect(engine.getByRole('cell').first()).toHaveText(newest.version)
    expect(inUse()).toBe(newest.version)

    await engine.getByRole('button', { name: `Use version ${OLD}` }).click()
    await expect(engine.getByRole('cell').first()).toHaveText(OLD, { timeout: 30_000 })
    expect(inUse()).toBe(OLD)
  } finally {
    await app.close()
  }
})
