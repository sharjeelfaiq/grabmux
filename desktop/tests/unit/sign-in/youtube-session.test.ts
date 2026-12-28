import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { sessionArgs } from '../../../scripts/youtube-session'

const header = '# Netscape HTTP Cookie File\n'
const cookie = (domain: string, name: string) =>
  `${domain}\tTRUE\t/\tTRUE\t1900000000\t${name}\tsecret-value\n`

let dir: string
let file: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-session-'))
  file = join(dir, 'cookies.txt')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('adds nothing when there is no session file', async () => {
  expect(await sessionArgs(file)).toEqual([])
})

it('uses a signed-in YouTube session', async () => {
  writeFileSync(
    file,
    header + cookie('.youtube.com', 'PREF') + `#HttpOnly_${cookie('.youtube.com', 'LOGIN_INFO')}`,
  )
  expect(await sessionArgs(file)).toEqual(['--cookies', file])
})

it.each([
  ['wrong format', '[{"domain":".youtube.com"}]', 'format'],
  ['no cookies', header, 'no readable cookies'],
  [
    'other sites',
    header + cookie('.youtube.com', 'LOGIN_INFO') + cookie('.bank.example', 'id'),
    'other sites',
  ],
  ['a lookalike site', header + cookie('.notyoutube.com', 'LOGIN_INFO'), 'other sites'],
  ['signed out', header + cookie('.youtube.com', 'PREF'), 'not signed in'],
])('refuses %s without showing cookie values', async (_name, text, message) => {
  writeFileSync(file, text)
  const error = await sessionArgs(file).then(
    () => undefined,
    (reason: Error) => reason,
  )
  expect(error?.message).toContain(message)
  expect(error?.message).not.toContain('secret-value')
})
