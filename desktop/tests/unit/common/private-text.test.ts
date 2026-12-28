import { describe, expect, it } from 'vitest'
import { hidePrivateText } from '@shared/backend/common/private-text'

describe('addresses in logs', () => {
  it.each([
    ['https://cdn.kites.example/v/k3y/a.mp4?ip=203.0.113.7#x', 'https://cdn.kites.example/...'],
    ['"https://cdn.kites.example/a?b=1" now', '"https://cdn.kites.example/..." now'],
    ["['-i', 'https://kites.example/it's/k3y', '-c']", "['-i', 'https://kites.example/...', '-c']"],
    ['(see https://kites.example/page).', '(see https://kites.example/...).'],
    ['wss://eva:pass@kites.example:81/a', 'wss://...@kites.example:81/...'],
    ['https:\\/\\/kites.example\\/k3y\\/a', 'https://kites.example/...'],
    ['next=https%3A%2F%2Fkites.example%2Fk3y', 'next=...'],
    ["Opening '/seg/1.ts?who=eva&k=1' for", "Opening '/...' for"],
    [
      'https://kites.example/ and https://kites.example',
      'https://kites.example/ and https://kites.example',
    ],
    [
      'http://203.0.113.7:80/a and http://[2001:db8::7]/a',
      'http://...:80/... and http://[...]/...',
    ],
  ])('%s', (line, clean) => {
    expect(hidePrivateText(line)).toBe(clean)
  })

  it('keeps the plain link of a public video on a known site, and nothing beside it', () => {
    expect(hidePrivateText('URL: https://www.youtube.com/watch?v=aqz-KE-bpKQ&si=who&pp=k3y')).toBe(
      'URL: https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    )
    expect(
      hidePrivateText("'https://www.tiktok.com/@kites/video/7300000000000000001?_t=who',"),
    ).toMatch(/^'https:\/\/www\.tiktok\.com\/@[a-z]*\/video\/7300000000000000001',$/)
    expect(hidePrivateText('https://www.youtube.com/youtubei/v1/player?key=a')).toBe(
      'https://www.youtube.com/...',
    )
  })
})

describe('what a log can say about the user', () => {
  it.each([
    ['Cookie: LOGIN=k3y; SID=k3y', 'Cookie: ...'],
    ["{'Set-Cookie': 'a=k3y; path=/'}", "{'Set-Cookie': ..."],
    ["ffmpeg -cookies 'a=k3y; path=/;' -i x", 'ffmpeg -cookies  ...'],
    ['Authorization: Basic azN5Og==', 'Authorization: ...'],
    ['sent bearer k3y.k3y.k3y-9', 'sent bearer ...'],
    ['.kites.example\tTRUE\t/\tTRUE\t1900000000\tSID\tk3y', '...'],
    ["'.kites.example\\tTRUE\\t/\\tTRUE\\t0\\tSID\\tk3y'", '...'],
    ['"access_token": "k3y", "x": 1', '"access_token": "...", "x": 1'],
    ['X-Api-Key: k3y', 'X-Api-Key: ...'],
    ['sig=k3y&expires=5', 'sig=...&expires=5'],
    ['found eyJhbGciOiJIUzI1NiJ9eyJzdWIiOiIxMjM0 there', 'found ... there'],
    ['your address is 203.0.113.7.', 'your address is ....'],
    ['kites.example/203.0.113.7:443', 'kites.example/...:443'],
    ['from 2001:db8:0:0:0:0:0:7, and [2001:db8::7]:443', 'from ..., and [...]:443'],
    ['ip 2001%3Adb8%3A%3A7', 'ip ...'],
    ['[generic] k3y-7: Downloading webpage', '[generic] ...: Downloading webpage'],
    ['ERROR: [generic] k3y 7: Unable to download', 'ERROR: [generic] ...: Unable to download'],
    ['[info] k3y-7: Downloading 1 format(s): 22', '[info] ...: Downloading 1 format(s): 22'],
  ])('%s', (line, clean) => {
    expect(hidePrivateText(line)).toBe(clean)
  })
})

it('leaves everything that helps to find a fault', () => {
  for (const line of [
    '[debug] yt-dlp version stable@2026.12.06 from yt-dlp/yt-dlp [a1b2c3d4e] (win_exe)',
    '[debug] Python 3.13.9 (CPython AMD64 64bit) - Windows-11-10.0.26300-SP0 (OpenSSL 3.5.4)',
    '[youtube] aqz-KE-bpKQ: Downloading webpage',
    '[youtube] [jsc:deno] Solving JS challenges using deno',
    '[generic] Extracting URL: https://kites.example',
    'WARNING: [generic] Falling back on generic information extractor',
    'ERROR: [youtube] aqz-KE-bpKQ: Sign in to confirm you’re not a bot. Use --cookies for this.',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
    "'--source-address', '0.0.0.0', '--cookies', 'C:\\work\\4f1c6f0a-6a3b-4f0e-9c1d-0a1b2c3d4e5f\\c'",
    'HTTP Error 403: Forbidden (caused by <HTTPError 403: Forbidden>)',
    'frame= 120 fps= 30 time=00:01:05.20 bitrate=1200.5kbits/s speed=1.5x at 12:30:45',
    '  File "yt_dlp\\extractor\\common.py", line 760, in extract',
    'Stream #0:0[0x1](und): Video: h264 (avc1 / 0x31637661), 1920x1080, 30 fps',
  ]) {
    expect(hidePrivateText(line)).toBe(line)
  }
})

it('says the same once more about what it has cleaned', () => {
  const line = 'GET https://eva:pass@kites.example/k3y?a=1 Cookie: a=b from 203.0.113.7'
  const clean = hidePrivateText(line)
  expect(hidePrivateText(clean)).toBe(clean)
})

it('is quick with very long lines', () => {
  const start = performance.now()
  for (const part of ['a1', 'https://', 'key', "'),", '1:', '1.', '-a', '\\t', '? ', 'cookie ']) {
    hidePrivateText(part.repeat(50_000))
  }
  expect(performance.now() - start).toBeLessThan(5000)
})
