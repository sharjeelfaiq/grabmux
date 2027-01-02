import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { REPORT_PAGE } from '@shared/app-info'

// These rules are explained in docs/security.md. Update both together.
const filesIn = (root: string, prefix = '') =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(tsx?|html|css)$/.test(name))
    .map((name) => ({
      name: prefix + name.replaceAll('\\', '/'),
      text: readFileSync(join(root, name), 'utf8'),
    }))
const files = [
  ...filesIn(join(import.meta.dirname, '../../src')),
  ...filesIn(join(import.meta.dirname, '../../../shared/src'), 'shared/'),
]
const filesWith = (pattern: RegExp) =>
  files.filter(({ text }) => pattern.test(text)).map(({ name }) => name)

it('starts programs in three reviewed places, and never through a shell', () => {
  expect(filesWith(/child_process/).sort()).toEqual([
    'main/app/powershell.ts',
    'main/engines/install.ts',
    'main/platform/run-program.ts',
  ])
  expect(filesWith(/shell: true|(?<!\.)\bexec\(|execSync|\beval\(|new Function/)).toEqual([])
})

it('names no web address except the known sites, our website, the form and this PC', () => {
  const hosts = files.flatMap(({ text }) =>
    [...text.matchAll(/(?:https?|wss?):\/\/([\w.-]+)/g)].map((match) => match[1]),
  )
  const known = [
    '127.0.0.1',
    'addons.mozilla.org',
    'api.github.com',
    'chromewebstore.google.com',
    'eu.i.posthog.com',
    'github.com',
    'grabmux.app',
    'i.ytimg.com',
    'sponsor.ajay.app',
    'raw.githubusercontent.com',
    ...(REPORT_PAGE ? ['tally.so'] : []),
    'player.vimeo.com',
    'vimeo.com',
    'www.dailymotion.com',
    'www.twitch.tv',
    'clips.twitch.tv',
    'kick.com',
    'www.pinterest.com',
    'www.snapchat.com',
    'www.linkedin.com',
    'www.threads.com',
    'bsky.app',
    // Only pictures come from here.
    'video.cdn.bsky.app',
    'soundcloud.com',
    'www.mixcloud.com',
    'www.facebook.com',
    'www.instagram.com',
    'www.reddit.com',
    'www.tiktok.com',
    'www.youtube.com',
    'x.com',
  ]
  expect([...new Set(hosts)].sort()).toEqual(known.sort())
})

it('tells how it is used in one reviewed place', () => {
  expect(filesWith(/posthog\.com|USAGE_ADDRESS/)).toEqual([
    'shared/backend/usage/create-usage.ts',
    'shared/backend/usage/send-step.ts',
  ])
  expect(filesWith(/sendStep\(/)).toEqual([
    'shared/backend/usage/send-step.ts',
    'shared/backend/usage/usage.ts',
  ])
  expect(filesWith(/USAGE_KEY/)).toEqual([
    'shared/backend/usage/create-usage.ts',
    'shared/facts/usage/key.ts',
  ])
})

it('opens web pages in one reviewed place', () => {
  expect(filesWith(/openExternal/)).toEqual(['main/index.ts'])
  // In the screens, openPage shows one of the app's own pages.
  const outsideScreens = filesWith(/\.openPage\(/).filter((file) => !file.startsWith('shared/ui/'))
  expect(outsideScreens).toEqual(['shared/backend/app/open-page.ts'])
})

it('gives the page no way to insert raw HTML', () => {
  expect(filesWith(/dangerouslySetInnerHTML|innerHTML/)).toEqual([])
})
