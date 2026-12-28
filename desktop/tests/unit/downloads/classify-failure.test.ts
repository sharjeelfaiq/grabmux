import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { botCheckHelp } from '@shared/ui/sign-in/bot-check'
import { failureMessage, FAILURES } from '../../../../shared/src/facts/problems/failures'
import { sample } from '../samples'

const errors = JSON.parse(sample('errors.json')) as { kind: string; output: string }[]

it.each(errors.map(({ kind, output }) => [kind, output]))('recognises %s: %s', (kind, output) => {
  expect(classifyFailure(output)).toBe(kind)
})

it('recognises the bot check', () => {
  expect(classifyFailure(sample('bot-check.txt'))).toBe('bot-check')
})

it.each([
  ['folder', "EACCES: permission denied, mkdtemp 'D:\\Videos\\.grabmux-XXXXXX'"],
  ['disk-full', 'ENOSPC: no space left on device, write'],
  ['folder', 'ERROR: unable to open for writing: [Errno 13] Permission denied'],
  ['folder', 'ERROR: unable to write data: [Errno 22] Invalid argument'],
  ['folder', "FileNotFoundError: [WinError 3] The system cannot find the path: 'video.webm'"],
  ['engine', 'spawn C:\\engines\\yt-dlp.exe ENOENT'],
  ['engine', 'Grabmux is missing ffmpeg. Reinstall Grabmux.'],
  ['network', 'Reading the video details took too long.'],
  ['extraction', 'yt-dlp did not return readable video details.'],
])('recognises a problem that Windows or Grabmux reports: %s', (kind, output) => {
  expect(classifyFailure(output)).toBe(kind)
})

// Python and curl on Android have other words for it than yt-dlp.exe.
it.each([
  '<urlopen error [Errno 7] No address associated with hostname>',
  '[Errno 8] hostname nor servname provided, or not known',
  '[Errno -3] Temporary failure in name resolution',
  '[Errno 101] Network is unreachable',
  '[Errno 113] No route to host',
  '[Errno 103] Software caused connection abort',
  '[Errno 104] Connection reset by peer',
  '[Errno 111] Connection refused',
  'Downloaded 2048 bytes, expected 22408 bytes',
  'Remote end closed connection without response',
  'Failed to perform, curl: (6) Could not resolve host: www.tiktok.com.',
  'Failed to perform, curl: (7) Failed to connect to www.tiktok.com port 443 after 20 ms: Could not connect to server.',
  'Failed to perform, curl: (18) transfer closed with 2000 bytes remaining to read.',
  'Failed to perform, curl: (52) Empty reply from server.',
  'Failed to perform, curl: (56) Recv failure: Software caused connection abort.',
])('recognises that the connection is the problem: %s', (reason) => {
  const read = `ERROR: [youtube] x: Unable to download API page: ${reason}; please report this issue on`
  const fetched = `ERROR: [download] Got error: ${reason}. Giving up after 3 retries`
  expect([read, fetched].map(classifyFailure)).toEqual(['network', 'network'])
})

it('falls back to a general message', () => {
  expect(classifyFailure('ERROR: something new')).toBe('unknown')
  expect(classifyFailure('')).toBe('unknown')
  // A warning about something that was worked around is not the reason.
  expect(classifyFailure('WARNING: HTTP Error 403\nERROR: something new')).toBe('unknown')
})

it('never promises to get past the bot check', () => {
  const { title } = FAILURES['bot-check']
  for (const engineUpdate of ['available', 'none', 'unknown'] as const) {
    const failure = { kind: 'bot-check', log: null, engineUpdate } as const
    const { now, others } = botCheckHelp(failure)
    const message = [failureMessage(failure), now, ...others].join('\n')
    expect(message).toMatch(
      /still works.*not a bot.*can pass after a while.*Other sites are not affected/s,
    )
    expect(message).toMatch(
      /hotspot.*mobile data.*not sure to help.*VPN.*None of this is sure to help/s,
    )
    expect(`${title} ${message}`).not.toMatch(/avoid|bypass|fix|cookie|sign in|sign-in/i)
  }
  const readme = readFileSync(join(import.meta.dirname, '../../../../README.md'), 'utf8')
  expect(readme).toMatch(/not a bot\. Grabmux cannot\s+prevent this/)
})

it('explains an age limit, offers a sign-in with its warning, and suggests no way around it', () => {
  const failure = { kind: 'age-check', log: null } as const
  const messages = [
    failureMessage({ ...failure, signIn: 'none' }),
    failureMessage({ ...failure, site: 'x', signIn: 'not-accepted' }),
    failureMessage({ ...failure, site: 'vimeo' }),
  ]
  expect(messages[0]).toMatch(/only to adults who are signed in.*YouTube may ban.*a spare one/)
  expect(messages[1]).toMatch(
    /^X also refuses it with your sign-in.*expired.*not try anything else/,
  )
  expect(messages[2]).toMatch(/Grabmux cannot save it/)
  expect(messages.join()).not.toMatch(/avoid|bypass|get past|get around|VPN|proxy/i)
})

it('offers a sign-in with its warning, and says when the check was', () => {
  const failure = { kind: 'bot-check', log: null } as const
  const offer = botCheckHelp({ ...failure, signIn: 'none' }).others.join('\n')
  expect(offer).toMatch(/You can use a sign-in\. YouTube may ban an account.*a spare one/s)
  expect(failureMessage({ ...failure, askedAt: Date.now() })).toMatch(
    /^That was today, .*Grabmux has not asked YouTube again/m,
  )
  // Another site is named by its own name.
  expect(failureMessage({ ...failure, site: 'tiktok', askedAt: 0 })).toMatch(/not asked TikTok/)
})
