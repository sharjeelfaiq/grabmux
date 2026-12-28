// Compares the programs that Grabmux brings with public lists of security faults. new-engines.yml
// runs it each week. A find makes the run fail, and GitHub then sends the owner a mail.
//   node known-faults.mjs
// What was looked at and does not touch Grabmux stands in .github/known-faults.json with the reason.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { get } from './new-engines.mjs'

const OSV = 'https://api.osv.dev/v1/query'
const NVD = 'https://services.nvd.nist.gov/rest/json/cves/2.0'
const USED = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'

const pypi = (name, old) => ({ osv: { name, ecosystem: 'PyPI' }, old })
const git = (name, old, tag) => ({ osv: { name, ecosystem: 'GIT' }, old, tag })
/** For what osv.dev does not know: the makers' own notices on GitHub. */
const makers = (repository) => ({ repository })

/**
 * Where faults of each program are listed. "old" is a version that is known to have some: if the
 * list then finds nothing, it no longer knows the program under this name.
 */
export const PLACES = {
  'yt-dlp': pypi('yt-dlp', '2024.1.1'),
  deno: { osv: { name: 'deno', ecosystem: 'crates.io' }, old: '1.30.0' },
  ffmpeg: git('https://git.ffmpeg.org/ffmpeg.git', 'n6.0', (version) => version.split('-')[0]),
  python: git('https://github.com/python/cpython', 'v3.12.0', (version) => `v${version}`),
  openssl: git('https://github.com/openssl/openssl', 'openssl-3.0.1', (v) => `openssl-${v}`),
  libxml2: git('https://gitlab.gnome.org/GNOME/libxml2', 'v2.11.0', (version) => `v${version}`),
  curl: git('https://github.com/curl/curl', 'curl-7_80_0', (version) => version),
  curl_cffi: pypi('curl_cffi', '0.5.0'),
  pycryptodomex: pypi('pycryptodomex', '3.10.0'),
  quickjs: {
    nvd: {
      word: 'quickjs',
      names: ['bellard:quickjs', 'quickjs_project:quickjs'],
      own: /^QuickJS /,
    },
    old: '2024-01-13',
  },
  lame: { nvd: { word: 'libmp3lame', names: ['lame_project:lame'], own: /^LAME / }, old: '3.99.5' },
  opus: makers('xiph/opus'),
  libffi: makers('libffi/libffi'),
  cffi: makers('python-cffi/cffi'),
  mutagen: makers('quodlibet/mutagen'),
  pycparser: makers('eliben/pycparser'),
  'curl-impersonate': makers('lexiforest/curl-impersonate'),
}

async function post(address, body) {
  const response = await fetch(address, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Grabmux' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`${address} answered ${response.status}`)
  return response.json()
}
const web = { get, post }

const compare = (one, other) => one.localeCompare(other, 'en', { numeric: true })
const numberIn = (version) => /\d+(?:[._]\d+)*/.exec(version)?.[0].replaceAll('_', '.') ?? ''

/** All pages of what osv.dev knows about one version. */
async function askOsv(osv, version, { post }) {
  const found = []
  let page
  do {
    const more = page && { page_token: page }
    const answer = await post(OSV, { package: osv, version, ...more })
    found.push(...(answer.vulns ?? []))
    page = answer.next_page_token
  } while (page)
  return found.map(
    ({ id, aliases = [], summary, details = '', severity = [], database_specific }) => ({
      ids: [id, ...aliases],
      text: summary || details,
      details,
      harm: harmOf(severity.map(({ score }) => score)) ?? database_specific?.severity ?? 'not said',
    }),
  )
}

async function askNvd({ word, names, own }, version, { get }) {
  const answer = JSON.parse(await get(`${NVD}?keywordSearch=${word}&resultsPerPage=2000`))
  // The answer also has faults of other versions and other programs.
  const listed = answer.vulnerabilities.filter(({ cve }) =>
    // For new faults nobody may have filled in the versions yet. Then only the text can say it.
    cve.configurations?.length > 0
      ? isListed(cve, names, version)
      : cve.descriptions.some(({ value }) => own.test(value.trim())),
  )
  return listed.map(({ cve }) => {
    const text = cve.descriptions.find(({ lang }) => lang === 'en')?.value ?? ''
    const scores = Object.values(cve.metrics ?? {}).flat()
    const harm = harmOf(scores.map(({ cvssData }) => cvssData?.vectorString ?? '')) ?? 'not said'
    return { ids: [cve.id], text, details: text, harm }
  })
}

/** Whether the fault stands there for exactly this version. */
export function isListed({ configurations = [] }, names, version) {
  const matches = configurations.flatMap(({ nodes }) => nodes.flatMap(({ cpeMatch }) => cpeMatch))
  return matches.some((match) => {
    const [, name, one] = /^cpe:2\.3:a:([^:]+:[^:]+):([^:]+):/.exec(match.criteria) ?? []
    if (!names.includes(name)) return false
    if (one !== '*') return one === '-' || one === version
    const { versionStartIncluding: from, versionStartExcluding: after } = match
    const { versionEndIncluding: to, versionEndExcluding: before } = match
    return (
      (!from || compare(version, from) >= 0) &&
      (!after || compare(version, after) > 0) &&
      (!to || compare(version, to) <= 0) &&
      (!before || compare(version, before) < 0)
    )
  })
}

/** Only notices whose range has this version, or whose range cannot be read. */
async function askMakers(repository, version, { get }) {
  const address = `https://api.github.com/repos/${repository}/security-advisories`
  const notices = JSON.parse(await get(`${address}?state=published&per_page=100`))
  return notices
    .filter(({ vulnerabilities }) => {
      const ranges = (vulnerabilities ?? []).map((item) => item.vulnerable_version_range ?? '')
      return ranges.length === 0 || ranges.some((range) => isInRange(range, numberIn(version)))
    })
    .map(({ ghsa_id, cve_id, summary, description, severity }) => ({
      ids: [ghsa_id, cve_id].filter(Boolean),
      text: summary,
      details: description ?? summary,
      harm: severity ?? 'not said',
    }))
}

/** Such as ">= 1.0, < 3.8.3". What cannot be read counts, so that somebody looks at it. */
export function isInRange(range, version) {
  return range.split(',').every((part) => {
    const [, sign, limit] = /^\s*(<=|>=|<|>|=)\s*v?(\d[\w.-]*)\s*$/.exec(part) ?? []
    if (!sign) return true
    const order = compare(version, limit)
    return { '<': order < 0, '<=': order <= 0, '>': order > 0, '>=': order >= 0, '=': !order }[sign]
  })
}

/** In words, from the standard description of a fault: what can somebody do with it? */
export function harmOf(vectors) {
  const has = (parts) => vectors.some((vector) => new RegExp(`/(${parts}):[HLPC]`).test(vector))
  if (has('VC|VI|C|I')) return 'can read or change something'
  return has('VA|A') ? 'can only stop the program' : null
}

/** osv.dev counts a fault of FFmpeg for all branches. The text names the last version that has it. */
export function isRepaired(details, version) {
  const [, word, last] =
    /^FFmpeg (?:versions? )?(?:[\d.]+ )?(before|through|prior to) (?:version )?n?(\d+(?:\.\d+)*)/i.exec(
      details,
    ) ?? []
  if (!word) return false
  const order = compare(numberIn(version), last)
  return word.toLowerCase() === 'through' ? order > 0 : order >= 0
}

/** The filters that the phone app is built with. The desktop app calls no others. */
export function filtersIn(options) {
  const lines = [...options.matchAll(/--enable-filter=(\S+)/g)]
  return new Set(lines.flatMap(([, names]) => names.split(',')))
}

/**
 * Whether Grabmux uses the part of FFmpeg that has the fault. A filter runs only when it is called
 * by its name. Everything else may be reached with a file, so it always counts.
 */
export function usesPart(details, filters) {
  const files = [...details.matchAll(/\blib\w+\/[\w/]+\.(?:c|h|asm|S)\b/g)].map(([file]) => file)
  if (files.length === 0) return true
  return files.some((file) => {
    const [, name] = /^libavfilter\/(?:[av]?f|[av]src|[av]sink|avf|src)_(\w+)\.c$/.exec(file) ?? []
    return !name || filters.has(name)
  })
}

/** Which programs and versions there are, each once. */
export async function programs(engines, { get } = web) {
  const list = new Map()
  for (const entries of Object.values(engines)) {
    for (const [name, { version }] of Object.entries(entries)) {
      list.set(`${name} ${version}`, { name, version })
    }
  }
  const inside = [...list.values()].find(({ name }) => name === 'curl-impersonate')
  if (inside) {
    // This one is made of curl, whose version stands only in its plan for the build.
    const at = `https://raw.githubusercontent.com/lexiforest/curl-impersonate/v${inside.version}`
    const plan = (await get(`${at}/CMakeLists.txt`)).toString()
    const version = /set\(CURL_VERSION "(curl-[\d_]+)"\)/.exec(plan)?.[1]
    if (!version) throw new Error('curl-impersonate does not say which curl is in it')
    list.set('curl', { name: 'curl', version })
  }
  return [...list.values()]
}

async function ask({ name, version }, internet) {
  const place = PLACES[name]
  if (!place) throw new Error('known-faults.mjs has no place to look for it')
  if (place.repository) return askMakers(place.repository, version, internet)
  const look = (version) =>
    place.osv ? askOsv(place.osv, version, internet) : askNvd(place.nvd, version, internet)
  const old = await look(place.old)
  if (old.length === 0) throw new Error(`The list knows no fault, not even of ${place.old}`)
  return look(place.tag?.(version) ?? version)
}

/** What has to be looked at, what does not touch Grabmux, and what could not be asked. */
export async function findFaults(engines, { known, options, internet = web }) {
  const filters = filtersIn(options)
  const result = { open: [], unused: [], problems: [], quiet: [] }
  const seen = new Map(known.flatMap(({ program, ids }) => ids.map((id) => [id, program])))
  let used = new Set()
  try {
    const { vulnerabilities } = JSON.parse(await internet.get(USED))
    used = new Set(vulnerabilities.map(({ cveID }) => cveID))
  } catch (error) {
    result.problems.push(`The list of faults that are being used: ${error.message}`)
  }
  for (const program of await programs(engines, internet)) {
    const { name, version } = program
    let faults
    try {
      faults = await ask(program, internet)
    } catch (error) {
      result.problems.push(`${name} ${version}: ${error.message}`)
      continue
    }
    if (PLACES[name].repository) result.quiet.push(`${name} ${version}`)
    const reported = new Set()
    for (const fault of faults) {
      const ids = fault.ids.filter((id) => !reported.has(id))
      // The same fault can be there under two numbers.
      if (ids.length < fault.ids.length) continue
      for (const id of ids) reported.add(id)
      if (name === 'ffmpeg' && isRepaired(fault.details, version)) continue
      if (ids.some((id) => seen.get(id) === name)) continue
      const isUsed = name !== 'ffmpeg' || usesPart(fault.details, filters)
      const isAttacked = ids.some((id) => used.has(id))
      ;(isUsed ? result.open : result.unused).push({ name, version, ...fault, isAttacked })
    }
  }
  return result
}

const short = (text) => text.replace(/\s+/g, ' ').trim().slice(0, 300)
/** Lines from the internet cannot be commands for GitHub, because each begins with words of ours. */
export function describe({ open, unused, problems, quiet }) {
  const line = ({ name, version, ids, text, harm, isAttacked }) =>
    `${name} ${version}: ${ids[0]}, ${harm}${isAttacked ? ', AND IT IS BEING USED' : ''}. ${short(text)}`
  return [
    ...open.map((fault) => `::error::Look at ${line(fault)}`),
    ...problems.map((problem) => `::error::Not checked: ${short(problem)}`),
    ...unused.map((fault) => `Not used by Grabmux: ${line(fault)}`),
    ...(quiet.length > 0
      ? [`Only their makers' own notices on GitHub were read: ${quiet.join(', ')}`]
      : []),
    `${open.length} to look at, ${unused.length} in parts that Grabmux does not use, ${problems.length} not checked`,
  ]
}

if (import.meta.main) {
  const root = join(import.meta.dirname, '../..')
  const read = (file) => readFileSync(join(root, file), 'utf8')
  const engines = Object.fromEntries(
    ['desktop', 'mobile'].map((app) => [app, JSON.parse(read(`${app}/engines.json`))]),
  )
  const result = await findFaults(engines, {
    known: JSON.parse(read('.github/known-faults.json')),
    options: read('mobile/scripts/engine/ffmpeg-options.sh'),
  })
  console.log(describe(result).join('\n'))
  if (result.open.length + result.problems.length > 0) {
    console.log('What to do: "When a program has a known fault" in docs/maintenance.md')
    process.exitCode = 1
  }
}
