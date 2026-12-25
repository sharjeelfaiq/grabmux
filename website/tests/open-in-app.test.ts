import { expect, test } from 'vitest'
import { deviceOf, openInApp } from '@/script/open-in-app'

const REEL = 'https://www.instagram.com/reel/CKiteReel01/?igsh=who-shared-it'
const both = 'Windows 11 and Android'

test('knows Windows and Android from everything else', () => {
  const agent = (system: string) => deviceOf(`Mozilla/5.0 (${system}) AppleWebKit/537.36`)
  expect(agent('Windows NT 10.0; Win64; x64')).toBe('windows')
  expect(agent('Linux; Android 16; K')).toBe('android')
  expect(agent('Android 16; Mobile; rv:140.0')).toBe('android')
  for (const other of [
    'iPhone; CPU iPhone OS 26_0 like Mac OS X',
    'Macintosh; Intel Mac OS X 10_15_7',
    'X11; Linux x86_64',
    'Windows Phone 10.0; ARM',
  ]) {
    expect(agent(other)).toBe('other')
  }
})

test('opens the app on Windows with the clean link', () => {
  expect(openInApp({ text: ` ${REEL} `, device: 'windows', systems: both })).toMatchObject({
    opens: 'grabmux://open/https%3A%2F%2Fwww.instagram.com%2Fp%2FCKiteReel01%2F',
    isProblem: false,
  })
})

test('leads Android to the download when the app is missing', () => {
  // A start time stays in it.
  const video = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
  const { opens } = openInApp({ text: `${video}&t=1m30s`, device: 'windows', systems: both })
  expect(opens).toBe(`grabmux://open/${encodeURIComponent(`${video}#t=90`)}`)
  expect(openInApp({ text: REEL, device: 'android', systems: both }).opens).toBe(
    'intent://open/https%3A%2F%2Fwww.instagram.com%2Fp%2FCKiteReel01%2F#Intent;scheme=grabmux;' +
      'package=app.grabmux;S.browser_fallback_url=https%3A%2F%2Fgrabmux.app%2Fdownload%23android;end',
  )
})

test('says where Grabmux runs on any other device', () => {
  const { opens, message } = openInApp({ text: REEL, device: 'other', systems: both })
  expect(opens).toBeUndefined()
  expect(message).toContain('Grabmux is for Windows 11 and Android.')
  const early = openInApp({ text: REEL, device: 'android', systems: 'Windows 11' })
  expect(early.opens).toBeUndefined()
  expect(early.message).toContain('Grabmux is for Windows 11.')
})

test.each([
  ['', 'Paste the link of a video.'],
  ['a kite', 'This is not a link.'],
  ['https://example.com/a', 'This link is from another site.'],
  ['javascript:alert(1)', 'This is not a link.'],
  ['https://www.youtube.com/@someone', 'Open one video from it'],
])('explains %j with the words of the app', (text, message) => {
  const result = openInApp({ text, device: 'windows', systems: both })
  expect(result.opens).toBeUndefined()
  expect(result.message).toContain(message)
})
