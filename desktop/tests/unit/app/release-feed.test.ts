import { GitHubProvider } from 'electron-updater/out/providers/GitHubProvider'
import { expect, it } from 'vitest'

const entry = (tag: string) =>
  `<entry><link rel="alternate" type="text/html" href="https://github.com/sharjeelfaiq/grabmux/releases/tag/${tag}"/><title>${tag}</title><content>Notes of ${tag}</content></entry>`

/** Answers like GitHub after an Android version was published and not marked as the latest. */
function answer(path: string): string {
  if (path.endsWith('/releases.atom')) {
    return `<?xml version="1.0"?><feed>${['android-1.0.1', 'android-1.0.0', '1.6.0', '1.5.0'].map(entry).join('')}</feed>`
  }
  if (path.endsWith('/releases/latest')) return '{"tag_name":"1.6.0"}'
  if (path.endsWith('/releases/download/1.6.0/latest.yml')) {
    return 'version: 1.6.0\nfiles:\n  - url: Grabmux-Setup-1.6.0.exe\n    sha512: abc\npath: Grabmux-Setup-1.6.0.exe\nsha512: abc\n'
  }
  throw new Error(`Nobody should ask for ${path}`)
}

it('finds the newest Windows version although Android versions are newer', async () => {
  const provider = new GitHubProvider(
    { provider: 'github', owner: 'sharjeelfaiq', repo: 'grabmux' },
    { allowPrerelease: false, currentVersion: '1.5.0', fullChangelog: false } as never,
    {
      isUseMultipleRangeRequest: false,
      platform: 'win32',
      executor: { request: ({ path }: { path: string }) => Promise.resolve(answer(path)) } as never,
    },
  )
  expect(await provider.getLatestVersion()).toMatchObject({
    tag: '1.6.0',
    version: '1.6.0',
    releaseNotes: 'Notes of 1.6.0',
  })
})
