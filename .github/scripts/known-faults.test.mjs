import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  describe,
  filtersIn,
  findFaults,
  harmOf,
  isInRange,
  isListed,
  isRepaired,
  namesVersion,
  PLACES,
  placesOf,
  programs,
  usesPart,
} from './known-faults.mjs'

const root = join(import.meta.dirname, '../..')
const read = (file) => readFileSync(join(root, file), 'utf8')
const engines = Object.fromEntries(
  ['desktop', 'mobile'].map((app) => [app, JSON.parse(read(`${app}/engines.json`))]),
)
const options = read('mobile/scripts/engine/ffmpeg-options.sh')
const CURL_PLAN = 'set(CURL_VERSION "curl-8_1_0")'
const places = Object.keys(PLACES).flatMap(placesOf)
const old = places.flatMap((place) => place.old ?? [])

/** Plays the lists on the internet. Each knows a fault of the old version, and of "faults". */
function lists({ faults = {}, silent = [], notices = {}, used = [], texts = [] } = {}) {
  const fault = (id) => ({ id, details: `Something in ${id}` })
  return {
    post: async (_address, { package: { name }, version }) => {
      if (silent.includes(name)) return {}
      const isOld = version === undefined || old.includes(version)
      return { vulns: isOld ? [fault('OLD-1')] : (faults[name] ?? []) }
    },
    get: async (address) => {
      if (address.includes('cisa.gov')) {
        return JSON.stringify({ vulnerabilities: used.map((cveID) => ({ cveID })) })
      }
      if (address.includes('CMakeLists')) return CURL_PLAN
      const repository = /repos\/(.+)\/security-advisories/.exec(address)?.[1]
      if (repository) return JSON.stringify(notices[repository] ?? [])
      const word = /keywordSearch=(\w+)/.exec(address)[1]
      if (places.some((place) => place.texts?.word === word)) {
        const all = silent.includes(word) ? [] : ['FFmpeg before 6.0 is bad', ...texts]
        return JSON.stringify({
          vulnerabilities: all.map((value, at) => ({
            cve: { id: `CVE-TEXT-${at}`, descriptions: [{ lang: 'en', value }] },
          })),
        })
      }
      const place = places.find(({ nvd }) => nvd?.word === word)
      const criteria = `cpe:2.3:a:${place.nvd.names[0]}:${place.old}:*`
      const configurations = [{ nodes: [{ cpeMatch: [{ criteria }] }] }]
      return JSON.stringify({
        vulnerabilities: [
          { cve: { id: 'CVE-1', descriptions: [{ lang: 'en', value: 'x' }], configurations } },
        ],
      })
    },
  }
}
const look = (internet, known = []) => findFaults(engines, { known, options, internet })

test('every program that Grabmux brings has a place to look', async () => {
  const names = (await programs(engines, lists())).map(({ name }) => name)
  assert.deepEqual([...new Set(names)].sort(), Object.keys(PLACES).sort())
})

test('is content when no list has a fault of these versions', async () => {
  const { open, unused, problems } = await look(lists())
  assert.deepEqual({ open, unused, problems }, { open: [], unused: [], problems: [] })
})

test('names a new fault once, and says when it is being used', async () => {
  const faults = {
    'yt-dlp': [
      { id: 'GHSA-1', aliases: ['CVE-2026-1'], summary: 'Bad\n::error::link' },
      { id: 'CVE-2026-1', details: 'The same one' },
    ],
  }
  const result = await look(lists({ faults, used: ['CVE-2026-1'] }))
  assert.equal(result.open.length, 1)
  const [line] = describe(result)
  assert.match(line, /^::error::Look at yt-dlp .*: GHSA-1, .*BEING USED\. Bad ::error::link$/)
})

test('leaves out what was looked at, but only for that program', async () => {
  const faults = { 'https://github.com/openssl/openssl': [{ id: 'CVE-2', details: 'Bad' }] }
  const known = (program) => [{ program, ids: ['CVE-2'] }]
  assert.equal((await look(lists({ faults }), known('openssl'))).open.length, 0)
  assert.equal((await look(lists({ faults }), known('python'))).open.length, 1)
})

test('does not pass in silence when a list is away or no longer knows a program', async () => {
  const quiet = await look(lists({ silent: ['deno'] }))
  assert.match(quiet.problems.join(), /^deno .*knows no fault/)
  const away = await look({
    get: () => Promise.reject(new Error('is away')),
    post: () => Promise.reject(new Error('is away')),
  }).catch((error) => error)
  assert.match(String(away.message), /is away/)
  const { post, get } = lists()
  const some = { get, post: () => Promise.reject(new Error('is away')) }
  assert.equal((await look(some)).problems.length > 5, true)
  assert.equal((await look({ get, post })).problems.length, 0)
})

test('asks every address of FFmpeg, and names a fault once that stands under several', async () => {
  const one = { id: 'CVE-2026-9', details: 'FFmpeg through 9.1 is bad' }
  const addresses = placesOf('ffmpeg').flatMap(({ osv }) => osv?.name ?? [])
  assert.equal(addresses.length, 3)
  for (const address of addresses) {
    assert.equal((await look(lists({ faults: { [address]: [one] } }))).open.length, 1, address)
    // An address that does not know FFmpeg any more is a problem, and the others are still read.
    const other = addresses.find((name) => name !== address)
    const result = await look(lists({ faults: { [other]: [one] }, silent: [address] }))
    assert.equal(result.open.length, 1)
    assert.match(result.problems.join(), /^ffmpeg .*knows no fault of \S+, not even/)
  }
  const everywhere = Object.fromEntries(addresses.map((name) => [name, [one]]))
  assert.equal((await look(lists({ faults: everywhere }))).open.length, 1)
})

test('finds a fault of FFmpeg that names the version only in its text', async () => {
  const texts = ['FFmpeg 8.0 through 9.1 is bad', 'FFmpeg through 9.0.2 is bad', 'About FFmpeg']
  const { open } = await look(lists({ texts }))
  assert.deepEqual(
    open.map(({ text }) => text),
    [texts[0]],
  )
  assert.match((await look(lists({ silent: ['ffmpeg'] }))).problems.join(), /knows nothing about/)
})

test('reads from a text which versions of FFmpeg have the fault', () => {
  const now = 'n9.1-7-gabc'
  assert.equal(namesVersion('FFmpeg 9.1 allows', now), true)
  assert.equal(namesVersion('FFmpeg versions 7.0 through 9.1 allow', now), true)
  assert.equal(namesVersion('FFmpeg before 6.1.7, 7.1.6, and 9.2 allows', now), true)
  assert.equal(namesVersion('FFmpeg before 6.1.7, 7.1.6, and 9.1 allows', now), false)
  assert.equal(namesVersion('FFmpeg 9.1.2 allows', now), false)
  assert.equal(namesVersion('FFmpeg before 2017-01-24 allows', now), false)
  assert.equal(namesVersion('FFmpeg git 20130328 through 20130501 allows', now), false)
})

test('reads the notices of the makers, with their ranges', async () => {
  const notice = (range) => ({
    ghsa_id: 'GHSA-3',
    summary: 'Bad',
    severity: 'high',
    vulnerabilities: [{ vulnerable_version_range: range }],
  })
  const at = (range) => look(lists({ notices: { 'libffi/libffi': [notice(range)] } }))
  assert.equal((await at('< 1.0')).open.length, 0)
  assert.equal((await at('< 99')).open.length, 1)
  assert.equal((await at('all of them')).open.length, 1)
})

test('understands ranges and lists of versions', () => {
  assert.equal(isInRange('>= 1.2, < 1.10', '1.9'), true)
  assert.equal(isInRange('>= 1.2, < 1.10', '1.10'), false)
  assert.equal(isInRange('= 2.0', '2.0'), true)
  const cve = (match) => ({ configurations: [{ nodes: [{ cpeMatch: [match] }] }] })
  const names = ['a:b']
  assert.equal(isListed(cve({ criteria: 'cpe:2.3:a:a:b:3.99:*' }), names, '3.100'), false)
  const until = { criteria: 'cpe:2.3:a:a:b:*:*', versionEndExcluding: '3.101' }
  assert.equal(isListed(cve(until), names, '3.100'), true)
  assert.equal(isListed(cve(until), names, '3.101'), false)
  assert.equal(isListed(cve(until), ['a:c'], '3.100'), false)
})

test('knows which faults of FFmpeg are repaired, and which part has them', () => {
  assert.equal(isRepaired('FFmpeg through 9.0.2 contains', 'n9.1-7-gabc'), true)
  assert.equal(isRepaired('FFmpeg 8.1 through 9.0.2 contains', 'n9.1-7-gabc'), true)
  assert.equal(isRepaired('FFmpeg through 9.1 contains', 'n9.1-7-gabc'), false)
  assert.equal(isRepaired('FFmpeg before 9.1 contains', 'n9.1-7-gabc'), true)
  assert.equal(isRepaired('A fault in FFmpeg', 'n9.1-7-gabc'), false)
  const filters = filtersIn(options)
  assert.equal(usesPart('in libavfilter/af_vibrato.c that', filters), false)
  assert.equal(usesPart('in libavfilter/vf_scale.c that', filters), true)
  assert.equal(usesPart('in libavfilter/textutils.c that', filters), true)
  assert.equal(usesPart('in libavfilter/af_vibrato.c and libavformat/mov.c', filters), true)
  assert.equal(usesPart('no file is named', filters), true)
})

test('says in words what a fault can do', () => {
  assert.equal(harmOf(['CVSS:3.1/AV:N/C:N/I:N/A:H']), 'can only stop the program')
  assert.equal(harmOf(['CVSS:4.0/AV:N/VC:L/VI:N/VA:N/SC:N']), 'can read or change something')
  assert.equal(harmOf([]), null)
})

test('each fault that was looked at has a reason and a day', () => {
  const list = JSON.parse(read('.github/known-faults.json'))
  for (const { program, ids, why, seen } of list) {
    assert.ok(PLACES[program], program)
    assert.ok(ids.length > 0)
    assert.ok(why.length > 30, why)
    assert.match(seen, /^\d{4}-\d\d-\d\d$/)
  }
})

test('the phone has no format of FFmpeg that Grabmux does not open', () => {
  const formats = read('shared/src/backend/engines/file-formats.ts').split('].join')[0]
  // docs/security.md has the reasons for the first three. The last one finds the kind of a picture.
  const others = ['concat', 'dash', 'hls', 'image2']
  const built = [...options.matchAll(/--enable-demuxer=(\S+)/g)].flatMap(([, names]) =>
    names.split(','),
  )
  assert.ok(built.length > 10)
  for (const name of built) {
    const known = `'${name.replace(/^image_/, '')}'`
    assert.ok(others.includes(name) || formats.includes(known), name)
  }
})
