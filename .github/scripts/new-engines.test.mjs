import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  failedTests,
  findNew,
  issues,
  lastBuildOfAMonth,
  openIssues,
  waitFor,
} from './new-engines.mjs'

const root = join(import.meta.dirname, '../..')
const engines = Object.fromEntries(
  ['desktop', 'mobile'].map((app) => [
    app,
    JSON.parse(readFileSync(join(root, app, 'engines.json'), 'utf8')),
  ]),
)
const sum = (text) => createHash('sha256').update(text).digest('hex')

/** Plays GitHub with one release of each program. The content of a file is its address. */
function web({ ytDlp, deno, quickjs, ffmpeg, changes = {} }) {
  const asset = (name, url = `https://files/${name}`) => ({
    name,
    digest: `sha256:${sum(url)}`,
    browser_download_url: url,
  })
  const zip = `ffmpeg-${ffmpeg.version}-win64-lgpl-shared-10.0.zip`
  const answers = {
    'repos/yt-dlp/yt-dlp/releases/latest': {
      tag_name: ytDlp,
      assets: ['yt-dlp', 'yt-dlp.exe', 'SHA2-256SUMS'].map((name) => asset(name)),
    },
    'files/SHA2-256SUMS': `${sum('https://files/yt-dlp')}  yt-dlp\n${sum('https://files/yt-dlp.exe')}  yt-dlp.exe\n`,
    'repos/denoland/deno/releases/latest': {
      tag_name: `v${deno}`,
      assets: ['', '.sha256sum'].map((end) => asset(`deno-x86_64-pc-windows-msvc.zip${end}`)),
    },
    'files/deno-x86_64-pc-windows-msvc.zip.sha256sum': `Algorithm : SHA256\r\nHash      : ${sum('https://files/deno-x86_64-pc-windows-msvc.zip').toUpperCase()}\r\nPath      : D:\\a\\deno-x86_64-pc-windows-msvc.zip\r\n`,
    'repos/bellard/quickjs/commits?path=VERSION&per_page=1': [{ sha: 'abc' }],
    'raw.githubusercontent.com/bellard/quickjs/abc/VERSION': `${quickjs}\n`,
    'repos/BtbN/FFmpeg-Builds/releases?per_page=100': [
      { tag_name: 'latest', assets: [] },
      {
        tag_name: ffmpeg.tag,
        assets: [
          zip,
          zip.replace('10.0', '9.1').replace('n10.0', 'n9.1'),
          'checksums.sha256',
          zip.replace('lgpl', 'gpl'),
        ].map((name) => asset(name)),
      },
    ],
    'files/checksums.sha256': `${sum(`https://files/${zip}`)}  ${zip}\n`,
    'repos/FFmpeg/FFmpeg/commits/1234567': { sha: '1234567890' },
    ...changes,
  }
  return async (address) => {
    const path = address.replace(/^https:\/\/(api\.github\.com\/)?/, '')
    const answer = answers[path] ?? address
    return Buffer.from(typeof answer === 'string' ? answer : JSON.stringify(answer))
  }
}
const present = {
  ytDlp: engines.desktop['yt-dlp'].version,
  deno: engines.desktop.deno.version,
  quickjs: engines.mobile.quickjs.version,
  ffmpeg: { tag: 'autobuild-2020-01-31-12-00', version: 'n10.0-3-g1234567' },
}
const NEW_FFMPEG = { ...present.ffmpeg, tag: 'autobuild-2026-12-01-12-00' }

test('finds nothing while everything is up to date', async () => {
  assert.deepEqual(await findNew(engines, web(present)), {
    found: [],
    problems: [],
    young: [],
  })
})

test('describes each new version with its published checksum', async () => {
  const read = web({ ...present, ytDlp: '2999.01.02', deno: '99.0.0', quickjs: '2999-01-01' })
  const { found } = await findNew(engines, read)
  assert.deepEqual(
    found.map(({ app, engine, version }) => [app, engine, version]),
    [
      ['desktop', 'yt-dlp', '2999.01.02'],
      ['mobile', 'yt-dlp', '2999.01.02'],
      ['desktop', 'deno', '99.0.0'],
      ['mobile', 'quickjs', '2999-01-01'],
    ],
  )
  const [desktop, , deno, mobile] = found
  assert.equal(desktop.engines['yt-dlp'].sha256, sum('https://files/yt-dlp.exe'))
  assert.deepEqual(desktop.engines['yt-dlp'].files, ['yt-dlp.exe'])
  assert.equal(deno.engines.deno.sha256, sum('https://files/deno-x86_64-pc-windows-msvc.zip'))
  // Only one program changes, so that a failure has one cause.
  assert.deepEqual(desktop.engines.deno, engines.desktop.deno)
  assert.match(mobile.engines.quickjs.url, /archive\/abc\.tar\.gz$/)
  assert.equal(mobile.engines.quickjs.sha256, sum(mobile.engines.quickjs.url))
})

test('takes the libraries of a new FFmpeg from its zip file', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-05') })
  const folder = 'ffmpeg-n10.0-3-g1234567-win64-lgpl-shared-10.0'
  const list = () => [`${folder}/bin/avcodec-64.dll`, `${folder}/bin/ffmpeg.exe`, `${folder}/a.txt`]
  const read = web({ ...present, ffmpeg: NEW_FFMPEG })
  const [desktop, mobile] = (await findNew(engines, read, list)).found
  assert.equal(desktop.engines.ffmpeg.folder, folder)
  assert.deepEqual(desktop.engines.ffmpeg.files, [
    'bin/ffmpeg.exe',
    'bin/ffprobe.exe',
    'bin/avcodec-64.dll',
    'LICENSE.txt',
  ])
  assert.match(mobile.engines.ffmpeg.url, /archive\/1234567890\.tar\.gz$/)
})

test('refuses a program whose checksums differ, and goes on with the next one', async () => {
  const changes = { 'files/SHA2-256SUMS': `${sum('a')}  yt-dlp\n${sum('b')}  yt-dlp.exe\n` }
  const read = web({ ...present, ytDlp: '2999.01.02', deno: '99.0.0', changes })
  const { found, problems } = await findNew(engines, read)
  assert.match(problems.join(), /^yt-dlp: .* has two different checksums$/)
  assert.deepEqual(
    found.map(({ engine }) => engine),
    ['deno'],
  )
})

test('says from which day on a new version may be taken', () => {
  const now = Date.parse('2026-12-27T12:00:00Z')
  assert.equal(waitFor('2026-12-26T12:00:00Z', now), '2026-12-29')
  assert.equal(waitFor('2026-12-24T11:00:00Z', now), null)
  assert.equal(waitFor(undefined, now), null)
})

test('uses only the last build of a month that is over', () => {
  const tags = [
    'autobuild-2027-01-04-12-00',
    'latest',
    'autobuild-2026-12-31-12-00',
    'autobuild-2026-11-30-12-45',
  ]
  assert.equal(lastBuildOfAMonth(tags, new Date('2027-01-05')), 'autobuild-2026-12-31-12-00')
  assert.equal(lastBuildOfAMonth([], new Date('2027-01-05')), undefined)
})

test('reads the failed tests of both programs', () => {
  const report = {
    testResults: [
      {
        name: 'C:\\a\\queue.test.ts',
        message: '',
        assertionResults: [
          { status: 'passed', fullName: 'works', title: 'works' },
          { status: 'failed', fullName: ' saves a video', title: 'saves a video' },
        ],
      },
      { name: '/a/broken.test.ts', message: 'Cannot start', assertionResults: [] },
    ],
  }
  assert.deepEqual(failedTests(report), ['saves a video', 'broken.test.ts'])
})

test('opens one issue for each version, and never the same one twice', async () => {
  const result = {
    engine: 'yt-dlp',
    version: '2999.01.02',
    isPassed: false,
    tests: ['saves `a`\nvideo'],
  }
  const wanted = issues(
    [
      { ...result, app: 'desktop' },
      { ...result, app: 'mobile', tests: [] },
      { ...result, app: 'desktop', engine: 'deno', version: '99.0.0', isPassed: true, tests: [] },
    ],
    'https://run',
  )
  assert.equal(wanted.length, 1)
  assert.equal(wanted[0].title, 'yt-dlp 2999.01.02 does not pass the tests of Grabmux')
  assert.match(wanted[0].body, /- `saves a video`/)
  assert.match(wanted[0].body, /could not be fetched, checked or built/)

  const saved = []
  const call = async (method, _path, issue) => {
    if (method === 'POST') saved.push(issue)
    return saved
  }
  assert.equal((await openIssues(wanted, 'a/b', call)).length, 1)
  assert.equal((await openIssues(wanted, 'a/b', call)).length, 0)
  assert.equal(saved.length, 1)
})
