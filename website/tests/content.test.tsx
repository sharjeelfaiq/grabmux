import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { FAILURES } from '@app/facts/problems/failures'
import { KnownProblem } from '@/components/known-problem'
import { Notes } from '@/components/notes'
import { TestResultFacts } from '@/components/test-result'
import { ANSWERS, PROBLEMS, textOf } from '@/content/problems'
import {
  ADDRESS,
  android,
  FEEDBACK_PAGE,
  hasSites,
  isPcAhead,
  newest,
  PROJECT,
  SENTENCE,
} from '@/lib/site'
import { isFrom, isSinceMoreSites } from '@/lib/releases'
import { HELP_PAGE } from '@app/app-info'
import { factsOf } from '@/lib/site-facts'
import { SITE_IDS, SITES } from '@app/facts/sites/sites'
import HomePage from '@/app/page'
import SitesPage from '@/app/sites/page'

// Threads comes with the versions after these two (GM-563).
const hasThreads =
  isFrom(newest.version, '1.7.0') || (android !== null && isFrom(android.version, '1.2.0'))
const KNOWN = SITE_IDS.length - (hasThreads ? 0 : 1)

test('has an answer for each message of the app, and for nothing else', () => {
  expect(Object.keys(ANSWERS).sort()).toEqual(Object.keys(FAILURES).sort())
  for (const { steps, meaning } of Object.values(ANSWERS)) {
    expect(steps.length).toBeGreaterThan(0)
    expect(meaning).not.toBe('')
  }
})

const hasMoreSites = hasSites || (android !== null && isSinceMoreSites(android.version))

test('explains only messages that a published version can show', () => {
  for (const kind of ['password', 'proxy', 'refused-site'] as const) {
    expect(PROBLEMS.includes(kind)).toBe(hasMoreSites)
  }
  expect(PROBLEMS).toEqual(expect.arrayContaining(['bot-check', 'private', 'story']))
})

test('names the site or website that a message is about', () => {
  expect(textOf('refused-site').title).toBe('Grabmux does not save from this website')
  expect(textOf('story').title).toBe('Instagram did not show this story')
  expect(textOf('preview').title).toBe('SoundCloud plays only a short part of this track')
  expect(textOf('elsewhere').title).toBe('There is no video of Reddit in this post')
  expect(textOf('refused').title).toBe('YouTube refused to send the video')
})

test('says which steps against a message the published Android app does not have', () => {
  const text = JSON.stringify(ANSWERS)
  expect(text.includes('On Windows, choose “Keep it')).toBe(isPcAhead)
  expect(text.includes('The app for Android cannot record streams yet.')).toBe(isPcAhead)
})

test('lists the sites as the apps do, but only those of the published versions', () => {
  const page = renderToStaticMarkup(<SitesPage />)
  const first = ['youtube', 'tiktok', 'facebook', 'instagram']
  for (const site of SITE_IDS) {
    const isShown =
      (hasMoreSites && (site !== 'threads' || hasThreads)) ||
      site === 'youtube' ||
      (android !== null && first.includes(site))
    const { works, not } = factsOf(site)
    expect(page.includes(`>${SITES[site]}</h2>`)).toBe(isShown)
    if (isShown) for (const part of [...works, ...not]) expect(page).toContain(`<li>${part}</li>`)
  }
  // Nobody may think that the Windows version before them has the other sites.
  const notYet = `Windows: Not in version ${newest.version}.`
  const shown = hasMoreSites ? KNOWN : first.length
  expect(page.split(notYet).length - 1).toBe(android && !hasSites ? shown - 1 : 0)
  expect(page).not.toContain('<img')
})

test('says what only the newer one of the two apps can do', () => {
  const home = renderToStaticMarkup(<HomePage />)
  const sites = renderToStaticMarkup(<SitesPage />)
  const count = (page: string, text: string) => page.split(text).length - 1
  expect(count(home, 'For now, only on Windows.')).toBe(isPcAhead ? 3 : 0)
  expect(home.includes('On a phone, it knows the first four for now.')).toBe(isPcAhead)
  expect(home.includes('<li>Whole playlists, channels and live streams</li>')).toBe(!hasSites)
  expect(home.includes('Playlists and channels</h3>')).toBe(hasSites)
  expect(count(sites, 'It cannot open lists or record live streams yet.')).toBe(isPcAhead ? 3 : 0)
  const missing = isPcAhead ? KNOWN - 4 : 0
  expect(count(sites, `Android: Not in version ${android?.version}.`)).toBe(missing)
})

test('never promises to avoid the bot check', () => {
  const text = JSON.stringify(ANSWERS['bot-check'])
  expect(text).toContain('Grabmux cannot prevent it')
  expect(text).toContain('It does not always get past the check')
  expect(text).toContain('may ban an account')
})

test('describes Grabmux with the same words everywhere', () => {
  const read = (file: string) =>
    readFileSync(path.join(import.meta.dirname, '../..', file), 'utf8').replace(/\s+(> )?/g, ' ')
  const words =
    'pen-source app for Windows 11 and Android that saves public videos you own or have permission to save.'
  for (const file of ['README.md', 'docs/launch/README.md', 'docs/launch/texts.md']) {
    expect(read(file)).toContain(words)
  }
  if (android && hasSites) expect(SENTENCE).toContain(words)
  expect(renderToStaticMarkup(<HomePage />)).toContain(SENTENCE)
})

test("takes the project's address from the app", () => {
  expect(PROJECT).toBe('https://github.com/sharjeelfaiq/grabmux')
  expect(FEEDBACK_PAGE.startsWith(PROJECT)).toBe(true)
  expect(HELP_PAGE).toBe(`${ADDRESS}/help`)
})

const textIn = (folder: string) =>
  readdirSync(path.join(import.meta.dirname, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(path.join(import.meta.dirname, folder, file), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')

test('names buttons and headings in quotes as the app does', () => {
  const windows = [
    'Apps',
    'Installed apps',
    'More info',
    'Run anyway',
    'Uninstall',
    'Windows protected your PC',
  ]
  const app = ['shared/src', 'desktop/src', 'mobile/src']
    .map((folder) => textIn(`../../${folder}`))
    .join()
  const website = textIn('../src/app') + textIn('../src/content')
  /** Of versions that are published. The pages use them only until the next one is. */
  const before = [
    'Paste link',
    'Choose subtitles',
    'Change list',
    'Save only a part',
    'Keep this list',
  ]
  /** With the number of videos in the middle, if there are several. */
  const made = ['Add to queue']
  /** A button of the website itself. */
  const own = textIn('../src/components')
  const names = new Set([...website.matchAll(/“([^”]+)”/g)].map(([, name]) => name!))
  expect(names.size).toBeGreaterThan(20)
  const unknown = [...names].filter(
    (name) =>
      ![...windows, ...before, ...made].includes(name) &&
      !app.includes(name) &&
      !own.includes(`> ${name} </button>`),
  )
  expect(unknown).toEqual([])
})

test('shows release notes as text and runs nothing in them', () => {
  const text = '- **Bold** and `code`\n- <script>alert(1)</script>\n\n[x](javascript:alert(1))'
  expect(renderToStaticMarkup(<Notes text={text} />)).toBe(
    '<ul class="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">' +
      '<li><strong class="font-semibold">Bold</strong> and <code>code</code></li>' +
      '<li>&lt;script&gt;alert(1)&lt;/script&gt;</li></ul><p>[x](javascript:alert(1))</p>',
  )
})

test('shows a known problem as text, with what fixes it on each system', () => {
  const outage = {
    id: 'one',
    site: 'YouTube',
    fails: 'Many videos cannot be read.',
    since: '2026-12-25',
    until: '2027-01-08',
    fixedIn: { windows: null, android: null, engine: null as string | null },
    failures: ['extraction'],
  }
  const text = () => renderToStaticMarkup(<KnownProblem outage={outage} />)
  expect(text()).toContain('Known problem with YouTube')
  expect(text()).toContain('There is no fix yet. This notice ends on 8 January 2027 at the latest.')
  expect(text()).not.toContain('<a ')
  outage.fixedIn = { windows: '1.5.1', android: '1.0.1', engine: '2026.12.30' } as never
  expect(text()).toContain(
    'Fixed with the download engine yt-dlp 2026.12.30 or Grabmux 1.5.1 for Windows or Grabmux 1.0.1 for Android.',
  )
})

const result = {
  app: 'Windows' as const,
  date: '2026-12-23',
  appVersion: '1.5.0',
  engineVersion: '2026.12.12',
  connection: 'home' as const,
  signedIn: false,
  planned: 50,
  saved: 30,
  savedLower: 0,
  failures: [{ kind: 'network' as const, count: 2 }],
  stopped: 'bot-check' as const,
}
const shown = (day: string, isLatest = true) =>
  renderToStaticMarkup(
    <TestResultFacts result={result} newest="1.6.0" today={new Date(day)} isLatest={isLatest} />,
  )

test('shows a bad test result as it is', () => {
  const text = shown('2026-12-25')
  expect(text).toContain('30 of 32 videos saved')
  expect(text).toContain('2 videos: YouTube could not be reached')
  expect(text).toContain('ended after 32 of 50 videos, because YouTube asked for proof')
  expect(text).toContain('without a sign-in')
  expect(text).toContain('The newest version is 1.6.0. It has not had this test yet.')
})

test('marks the last result once it is older than 60 days', () => {
  expect(shown('2027-02-21')).not.toContain('data-old-result')
  expect(shown('2027-02-22')).toContain('older than 60 days')
  expect(shown('2027-02-22', false)).not.toContain('data-old-result')
})

test('changes as calmly as docs/design says', () => {
  const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8')
  const styles = read('../src/app/app.css')
  const [fade, short, touchFade, touchShort] = [...styles.matchAll(/--motion-\w+: (\d+)ms/g)].map(
    (match) => match[1],
  )
  const design = read('../../docs/design/README.md')
  expect(design).toContain(`Colours take ${fade} or ${touchFade} ms.`)
  expect(design).toContain(`What appears takes ${short} or ${touchShort} ms`)
})
