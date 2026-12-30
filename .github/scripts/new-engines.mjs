// Looks for new versions of the programs that Grabmux brings, and reports those that do not work.
// new-engines.yml runs it each week. It changes nothing in the repository.
//   node new-engines.mjs find <folder>          writes an engines.json with each new version
//   node new-engines.mjs result <app> <engine> <version> <outcome> <report of the tests> <folder>
//   node new-engines.mjs report <folder>        opens one issue for each version that failed
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const API = 'https://api.github.com/repos'
const TITLES = { 'yt-dlp': 'yt-dlp', deno: 'Deno', quickjs: 'QuickJS', ffmpeg: 'FFmpeg' }
const sum = (data) => createHash('sha256').update(data).digest('hex')
const newer = (one, other) => one.localeCompare(other, 'en', { numeric: true }) > 0

/** Only GitHub's own interface gets the token of the workflow. */
export async function get(address, tries = 4) {
  const token = address.startsWith(`${API}/`) ? process.env.GITHUB_TOKEN : undefined
  const headers = { 'User-Agent': 'Grabmux', ...(token && { Authorization: `Bearer ${token}` }) }
  const response = await fetch(address, { headers })
  if (response.ok) return Buffer.from(await response.arrayBuffer())
  if (response.status < 500 || tries <= 1) throw new Error(`${address} answered ${response.status}`)
  await new Promise((done) => setTimeout(done, 5000))
  return get(address, tries - 1)
}

/**
 * The checksum that the makers of a program published in a file of their own. It has to be the one
 * that GitHub calculated when they uploaded the program.
 */
async function publishedSum(assets, name, sumsName, read) {
  const asset = assets.find((asset) => asset.name === name)
  const sums = assets.find((asset) => asset.name === sumsName)
  if (!asset || !sums) throw new Error(`The release has no ${asset ? sumsName : name}`)
  // PowerShell writes two bytes for each letter.
  const text = (await read(sums.browser_download_url)).toString().replaceAll('\0', '')
  const HASH = /\b[0-9a-f]{64}\b/i
  // Either one line for each file, or a file for this program alone.
  const own = text.split(/\r?\n/).find((line) => line.trim().endsWith(name) && HASH.test(line))
  const isAlone = sumsName.startsWith(name)
  const found = HASH.exec(own ?? (isAlone ? text : ''))?.[0].toLowerCase()
  if (!found) throw new Error(`${sumsName} has no checksum of ${name}: ${text.slice(0, 300)}`)
  if (asset.digest !== `sha256:${found}`) throw new Error(`${name} has two different checksums`)
  return { url: asset.browser_download_url, sha256: found }
}

const ask = async (path, read) => JSON.parse(await read(`${API}/${path}`))
const licenceAt = async (url, read) => ({ url, sha256: sum(await read(url)) })

async function ytDlp({ desktop, mobile }, read) {
  const {
    tag_name: version,
    assets,
    published_at: published,
  } = await ask('yt-dlp/yt-dlp/releases/latest', read)
  if (!newer(version, desktop['yt-dlp'].version) && !newer(version, mobile['yt-dlp'].version))
    return
  const source = `https://github.com/yt-dlp/yt-dlp/releases/download/${version}/yt-dlp.tar.gz`
  const text = `https://raw.githubusercontent.com/yt-dlp/yt-dlp/${version}/THIRD_PARTY_LICENSES.txt`
  const licenceFile = await licenceAt(text, read)
  const change = async (name) => ({
    version,
    ...(await publishedSum(assets, name, 'SHA2-256SUMS', read)),
    source,
    licenceFile,
  })
  const [exe, zip] = [await change('yt-dlp.exe'), await change('yt-dlp')]
  return { version, published, desktop: exe, mobile: zip }
}

async function deno({ desktop }, read) {
  const release = await ask('denoland/deno/releases/latest', read)
  const { tag_name: tag, assets, published_at: published } = release
  const version = tag.replace(/^v/, '')
  if (!newer(version, desktop.deno.version)) return
  const name = 'deno-x86_64-pc-windows-msvc.zip'
  return {
    version,
    published,
    desktop: {
      version,
      ...(await publishedSum(assets, name, `${name}.sha256sum`, read)),
      source: `https://github.com/denoland/deno/archive/refs/tags/${tag}.tar.gz`,
      licenceFile: await licenceAt(
        `https://raw.githubusercontent.com/denoland/deno/${tag}/LICENSE.md`,
        read,
      ),
    },
  }
}

/** QuickJS publishes no checksums, but the address names the exact commit. */
async function quickjs({ mobile }, read) {
  const [{ sha, commit }] = await ask('bellard/quickjs/commits?path=VERSION&per_page=1', read)
  const raw = `https://raw.githubusercontent.com/bellard/quickjs/${sha}/VERSION`
  const version = (await read(raw)).toString().trim()
  if (!newer(version, mobile.quickjs.version)) return
  const url = `https://github.com/bellard/quickjs/archive/${sha}.tar.gz`
  const published = commit?.committer.date
  return { version, published, mobile: { version, url, sha256: sum(await read(url)), source: url } }
}

const buildDate = (text) => /autobuild-(\d{4}-\d{2}-\d{2}-\d{2}-\d{2})/.exec(text)?.[1] ?? ''
/** BtbN keeps only the last build of each month, so the present month does not count. */
export function lastBuildOfAMonth(tags, now = new Date()) {
  const month = now.toISOString().slice(0, 7)
  return tags
    .filter((tag) => buildDate(tag) && buildDate(tag) < month)
    .sort()
    .at(-1)
}

function filesInZip(zip) {
  const file = join(mkdtempSync(join(tmpdir(), 'grabmux-zip-')), 'ffmpeg.zip')
  writeFileSync(file, zip)
  return execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).split('\n')
}

async function ffmpeg({ desktop, mobile }, read, list = filesInZip) {
  const releases = await ask('BtbN/FFmpeg-Builds/releases?per_page=100', read)
  const tag = lastBuildOfAMonth(releases.map(({ tag_name }) => tag_name))
  if (!tag || buildDate(tag) <= buildDate(desktop.ffmpeg.url)) return
  const { assets } = releases.find(({ tag_name }) => tag_name === tag)
  const name = assets
    .map(({ name }) => name)
    .filter((name) => /^ffmpeg-(n[\d.]+\S*)-win64-lgpl-shared-[\d.]+\.zip$/.test(name))
    .sort((one, other) => (newer(one, other) ? 1 : -1))
    .at(-1)
  if (!name) throw new Error(`${tag} has no LGPL build of a released FFmpeg`)
  const version = /^ffmpeg-(\S+)-win64-/.exec(name)[1]
  if (version === desktop.ffmpeg.version && version === mobile.ffmpeg.version) return
  const zip = await publishedSum(assets, name, 'checksums.sha256', read)
  const data = await read(zip.url)
  if (sum(data) !== zip.sha256) throw new Error(`${zip.url} has the wrong checksum`)
  const folder = name.replace(/\.zip$/, '')
  // The numbers in these names change with a new main version.
  const libraries = list(data)
    .filter((file) => /\/bin\/\w+-\d+\.dll$/.test(file))
    .map((file) => file.slice(folder.length + 1))
    .sort()
  const files = desktop.ffmpeg.files.filter((file) => !file.endsWith('.dll'))
  files.splice(2, 0, ...libraries)

  const commit = /-g([0-9a-f]+)$/.exec(version)?.[1] ?? version
  const { sha } = await ask(`FFmpeg/FFmpeg/commits/${commit}`, read)
  const source = `https://github.com/FFmpeg/FFmpeg/archive/${sha}.tar.gz`
  const buildScripts = `https://github.com/BtbN/FFmpeg-Builds/archive/refs/tags/${tag}.tar.gz`
  return {
    version,
    desktop: { version, ...zip, folder, files, source, buildScripts },
    mobile: { version, url: source, sha256: sum(await read(source)), source },
  }
}

/**
 * A new version is tried at once, but goes into Grabmux only after three days. Most programs that
 * somebody has tampered with are found by then.
 */
export function waitFor(published, now = Date.now()) {
  const from = Date.parse(published ?? '') + 3 * 24 * 60 * 60 * 1000
  return from > now ? new Date(from).toISOString().slice(0, 10) : null
}

/** Every new version with what it changes in the engines.json of each app. */
export async function findNew(engines, read = get, list = undefined) {
  const found = []
  const problems = []
  const young = []
  for (const [engine, look] of Object.entries({ 'yt-dlp': ytDlp, deno, quickjs, ffmpeg })) {
    let result
    try {
      result = await look(engines, read, list)
    } catch (error) {
      // The other programs can still be tried.
      problems.push(`${TITLES[engine]}: ${error.message}`)
    }
    const { version, published, ...apps } = result ?? {}
    const from = waitFor(published)
    if (from) young.push(`${TITLES[engine]} ${version} is new. Take it from ${from} on.`)
    for (const [app, change] of Object.entries(apps)) {
      if (engines[app][engine].version === version) continue
      const changed = { ...engines[app], [engine]: { ...engines[app][engine], ...change } }
      found.push({ app, engine, version, engines: changed })
    }
  }
  return { found, problems, young }
}

/** The names of the failed tests, from the report of Vitest or Jest. */
export function failedTests(report) {
  return report.testResults.flatMap(({ name, message, assertionResults }) => {
    const failed = assertionResults.filter(({ status }) => status === 'failed')
    if (failed.length > 0) return failed.map(({ fullName, title }) => (fullName || title).trim())
    // A file that could not even start.
    return message && assertionResults.length === 0 ? [name.split(/[\\/]/).at(-1)] : []
  })
}

const oneLine = (text) => text.replace(/[\s`]+/g, ' ').slice(0, 200)
/** One text for each version that failed, with both apps in it. */
export function issues(results, run) {
  const failed = results.filter(({ isPassed }) => !isPassed)
  const versions = [...new Set(failed.map(({ engine, version }) => `${engine} ${version}`))]
  return versions.map((name) => {
    const [engine, version] = name.split(' ')
    const parts = results.filter((item) => item.engine === engine && item.version === version)
    const lines = parts.flatMap(({ app, isPassed, tests }) => [
      '',
      `**${app === 'desktop' ? 'Windows' : 'Android'}**: ${isPassed ? 'all tests passed.' : 'failed.'}`,
      '',
      ...tests.slice(0, 50).map((test) => `- \`${oneLine(test)}\``),
      ...(isPassed || tests.length > 0
        ? []
        : ['- The program could not be fetched, checked or built. See the run.']),
    ])
    return {
      title: `${TITLES[engine]} ${version} does not pass the tests of Grabmux`,
      body: [
        `The weekly trial of new versions found this. Nothing in Grabmux was changed.`,
        ...lines,
        '',
        `The run: ${run}`,
        '',
        'What to do: "When a new program fails its trial" in docs/maintenance.md.',
      ].join('\n'),
    }
  })
}

/** Opens what is not there yet. A closed issue counts too, so that nobody has to close it twice. */
export async function openIssues(wanted, repository, call = callGitHub) {
  const titles = []
  for (let page = 1; page <= 50 && wanted.length > 0; page++) {
    const list = await call('GET', `${repository}/issues?state=all&per_page=100&page=${page}`)
    titles.push(...list.map(({ title }) => title))
    if (list.length < 100) break
  }
  const missing = wanted.filter(({ title }) => !titles.includes(title))
  for (const issue of missing) await call('POST', `${repository}/issues`, issue)
  return missing.map(({ title }) => title)
}
async function callGitHub(method, path, body) {
  const response = await fetch(`${API}/${path}`, {
    method,
    headers: {
      'User-Agent': 'Grabmux',
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    },
    ...(body && { body: JSON.stringify(body) }),
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`)
  return response.json()
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const commands = {
  async find(folder) {
    const root = join(import.meta.dirname, '../..')
    const engines = Object.fromEntries(
      ['desktop', 'mobile'].map((app) => [app, readJson(join(root, app, 'engines.json'))]),
    )
    const { found, problems, young } = await findNew(engines)
    mkdirSync(folder, { recursive: true })
    for (const { app, engine, engines } of found) {
      writeFileSync(join(folder, `${app}-${engine}.json`), JSON.stringify(engines, null, 2) + '\n')
    }
    const outputs = ['desktop', 'mobile'].map((app) => {
      const list = found.filter((item) => item.app === app)
      return `${app}=${JSON.stringify(list.map(({ engine, version }) => ({ engine, version })))}\n`
    })
    console.log(outputs.join(''))
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, outputs.join(''))
    for (const text of young) console.log(`::notice::${text}`)
    for (const problem of problems) console.log(`::error::${problem}`)
    process.exitCode = problems.length > 0 ? 1 : 0
  },
  result(app, engine, version, outcome, report, folder) {
    let tests = []
    try {
      tests = failedTests(readJson(report))
    } catch {
      // The program could not even be fetched or built, so there is no report.
    }
    const result = { app, engine, version, isPassed: outcome === 'success', tests }
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, `${app}-${engine}.json`), JSON.stringify(result, null, 2) + '\n')
    console.log(result)
  },
  async report(folder) {
    const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, DRY_RUN } = process.env
    const run = `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`
    const results = readdirSync(folder).map((name) => readJson(join(folder, name)))
    const wanted = issues(results, run)
    for (const { title, body } of wanted) console.log(`${title}\n\n${body}\n`)
    if (DRY_RUN === 'true')
      return console.log('Only a trial of the workflow, so no issue is opened.')
    console.log('Opened:', await openIssues(wanted, GITHUB_REPOSITORY))
  },
}

if (import.meta.main) {
  const [command, ...args] = process.argv.slice(2)
  await commands[command](...args)
}
