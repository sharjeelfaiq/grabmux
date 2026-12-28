import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { test } from 'node:test'

// A file that is moved or deleted must not leave a document behind that still names it (GM-321).
const root = join(import.meta.dirname, '../..')
const read = (file) => readFileSync(join(root, file), 'utf8')
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .filter((file) => existsSync(join(root, file)))
const parentsOf = (file) =>
  file.split('/').flatMap((_, count, parts) => (count ? [parts.slice(0, count).join('/')] : []))
const places = new Set(files.flatMap((file) => [file, ...parentsOf(file)]))
/** What will be moved or deleted. GM-318 and GM-323 take these two away. */
const PLANS = ['docs/folder-plan.md', 'docs/unused.md']
const documents = files.filter((file) => file.endsWith('.md') && !PLANS.includes(file))

/** The address that GitHub gives a heading. */
const addressOf = (heading) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replaceAll(' ', '-')

test('every link of a document inside the repository leads to something', () => {
  const dead = documents.flatMap((document) =>
    [...read(document).matchAll(/\]\((?!https?:|mailto:)([\w./-]*)(?:#([^)\s]+))?\)/g)]
      .filter(([, link, heading]) => {
        const target = link ? posix.join(posix.dirname(document), link) : document
        if (!places.has(target.replace(/\/$/, ''))) return true
        if (!heading || !target.endsWith('.md')) return false
        const headings = [...read(target).matchAll(/^#+ (.+)$/gm)]
        return !headings.some(([, text]) => addressOf(text) === heading)
      })
      .map(([link]) => `${document}: ${link}`),
  )
  assert.deepEqual(dead, [])
})

/** A build, a test or a trial makes these, or they belong to another project. */
const ELSEWHERE = [
  /^desktop\/(\.dev|dist|vendor)\b/,
  /^(engines|licences|extractor|yt_dlp)\//,
  /^(\/?\.well-known|\.dev)\//,
  /^(connect|docs|home|open-in-app|visits)\.js$/,
  /^grabmux(-[\w-]+)?\.db$/,
  /^(SHA256SUMS|SOURCES|ANDROID_KEY|robots)\.txt$/,
  /^(latest\.yml|(out\/)?(sitemap\.xml|llms\.txt)|sponsorblock\.py|scripts\/build\.py|\.\w+)$/,
  /^((active|installed)\.json|start\.py|p[01]\.ts|(Next|Node)\.js)$/,
]
const PART = /^(desktop|mobile|shared|website|docs|scripts|\.github)\//
const KIND = /\.(tsx?|mjs|cjs|js|kts?|json|ya?ml|md|sh|cs|ps1|py|css|webp|svg|ico|txt|db|xml)$/

// The tables name a file by the end of its path, and leave out "src" after the first folder.
const known = new Set(
  [...places].flatMap((place) =>
    [place, place.replace('/src/', '/')].flatMap((path) =>
      path.split('/').map((_, start, parts) => parts.slice(start).join('/')),
    ),
  ),
)
const isDead = (name) => !known.has(name) && !ELSEWHERE.some((pattern) => pattern.test(name))

test('every file that a document names is there', () => {
  const dead = documents.flatMap((document) =>
    [...read(document).matchAll(/`([\w.@[\]/-]+)`/g)]
      .map(([, name]) => name.replace(/^\.\//, '').replace(/\/$/, ''))
      .filter((name) => (KIND.test(name) || PART.test(name)) && isDead(name))
      .map((name) => `${document}: ${name}`),
  )
  assert.deepEqual([...new Set(dead)], [])
})

test('every file that a comment or a template names is there', () => {
  const code = files.filter((file) =>
    /\.(tsx?|mjs|cjs|js|kts?|ya?ml|cs|sh|css|nsh|py|ps1)$/.test(file),
  )
  const dead = code.flatMap((file) =>
    read(file)
      .split('\n')
      .flatMap((line) => {
        const [, comment = ''] = /(?:^\s*(?:\/\/|\/?\*|#)|\s\/\/ | # )(.*)$/.exec(line) ?? []
        const words = comment
          .replace(/https?:\S+/g, '')
          .matchAll(/(?<![\w/.@<>${}*-])[\w@[][\w.@[\]/-]*/g)
        return [...words].map(([word]) => word.replace(/\.$/, ''))
      })
      .filter((name) => KIND.test(name) && isDead(name))
      .map((name) => `${file}: ${name}`),
  )
  assert.deepEqual([...new Set(dead)], [])
})
