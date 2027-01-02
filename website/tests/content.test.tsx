import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { FAILURES } from '@app/facts/problems/failures'
import { KnownProblem } from '@/components/known-problem'
import { Notes } from '@/components/notes'
import { TestResultFacts } from '@/components/test-result'
import { ANSWERS, PROBLEMS, textOf } from '@/content/problems'
import {
  ADDRESS,
  android,
  FEEDBACK_PAGE,
  has,
  isPcAhead,
  newest,
  PROJECT,
  SENTENCE,
} from '@/lib/site'
import { HELP_PAGE } from '@app/app-info'
import { factsOf } from '@/lib/site-facts'
import { SITE_IDS, SITES } from '@app/facts/sites/sites'
import { ALL_GUIDES, guidesOfVersion } from '@/content/guides'
import { FUNCTIONS, hasSince, type FunctionName, type Since, type System } from '@/lib/functions'
import { allNames, NAMES_BEFORE, NAMES_TO_COME } from '@/lib/names'
import HomePage from '@/app/page'
import SitesPage from '@/app/sites/page'

// Only the build of Next.js knows what to do with a typeface.
vi.mock('next/font/local', () => ({ default: () => ({ variable: 'letters' }) }))

test('has an answer for each message of the app, and for nothing else', () => {
  expect(Object.keys(ANSWERS).sort()).toEqual(Object.keys(FAILURES).sort())
  for (const { steps, meaning } of Object.values(ANSWERS)) {
    expect(steps.length).toBeGreaterThan(0)
    expect(meaning).not.toBe('')
  }
})

test('explains only messages that a published version can show', () => {
  for (const kind of ['server', 'stuck', 'story-ended'] as const)
    expect(PROBLEMS.includes(kind)).toBe(has('look'))
  expect(PROBLEMS).toEqual(expect.arrayContaining(['bot-check', 'private', 'story', 'password']))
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

test('lists the sites as the apps do, and says what the published version lacks', () => {
  const page = renderToStaticMarkup(<SitesPage />)
  const count = (text: string) => page.split(text).length - 1
  for (const site of SITE_IDS) {
    const { works, not } = factsOf(site)
    expect(page).toContain(`>${SITES[site]}</h2>`)
    for (const part of [...works, ...not]) expect(page).toContain(`<li>${part}</li>`)
  }
  expect(count(`Android: Not in version ${android.version}.`)).toBe(
    isPcAhead ? SITE_IDS.length - 4 : 0,
  )
  expect(count('It cannot open lists or record live streams yet.')).toBe(isPcAhead ? 3 : 0)
  expect(page).not.toContain('<img')
  expect(newest.version).toMatch(/^\d/)
})

test('says on the start page what only one of the two apps can do', () => {
  const home = renderToStaticMarkup(<HomePage />)
  const lines = home.split('For now, only on Windows.').length - 1
  expect(lines).toBe(isPcAhead ? 3 : 0)
  expect(home.includes('On a phone, it knows the first four for now.')).toBe(isPcAhead)
  expect(home.includes('In a terminal')).toBe(has('terminal'))
  expect(home.includes('Then watch, listen and sort')).toBe(has('watch'))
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
  expect(SENTENCE).toContain(words)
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

/** What stands on buttons and lines of Windows, Android, Claude and other programs. */
const OF_OTHERS = [
  'Apps',
  'Developer',
  'Edit Config',
  'Hash',
  'Install',
  'Installed apps',
  'More info',
  'Run anyway',
  'Uninstall',
  'Windows protected your PC',
]
const app = ['shared/src', 'desktop/src', 'mobile/src']
  .map((folder) => textIn(`../../${folder}`))
  .join()

test('names buttons and headings in quotes as the app does', () => {
  const website = textIn('../src/app') + textIn('../src/content')
  /** With the number of videos in the middle, if there are several. */
  const made = ['Add to queue']
  /** A button of the website itself. */
  const own = textIn('../src/components')
  /** Not a name: a word of the app, a file, and the video of an example. */
  const others = ['03 - Chapter', 'automatic', 'Building the Webb telescope']
  const names = new Set([...website.matchAll(/“([^”]+)”/g)].map(([, name]) => name!))
  expect(names.size).toBeGreaterThan(20)
  const unknown = [...names].filter(
    (name) =>
      ![...OF_OTHERS, ...others, ...made].includes(name) &&
      !app.includes(name) &&
      !own.includes(`>${name}</button>`),
  )
  expect(unknown).toEqual([])
})

test('has a guide for every function, and keeps each guide short', () => {
  const explained = new Set(ALL_GUIDES.flatMap(({ functions }) => functions))
  // They are on pages of their own: the sites, the answer about a bot check, and the look itself.
  const elsewhere = ['sites', 'reminder', 'look', 'newTexts']
  expect(Object.keys(FUNCTIONS).filter((name) => !explained.has(name as FunctionName))).toEqual(
    elsewhere,
  )
  expect(new Set(ALL_GUIDES.map(({ id }) => id)).size).toBe(ALL_GUIDES.length)
  for (const { id, sections, lead } of ALL_GUIDES) {
    const page = renderToStaticMarkup(
      <>
        <p>{lead}</p>
        {sections.map(({ content }, place) => (
          <div key={place}>{content}</div>
        ))}
      </>,
    )
    const words = page
      .replace(/<table[\s\S]*?<\/table>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .split(/\s+/)
    expect(words.length, `words in ${id}`).toBeLessThanOrEqual(260)
    for (const [list] of page.matchAll(/<ol[\s\S]*?<\/ol>/g))
      expect(list.split('<li').length - 1, `steps in ${id}`).toBeLessThanOrEqual(7)
  }
})

test('leads from a version to the guides for what it brought', () => {
  const names = (system: System, version: string, before: string) =>
    guidesOfVersion(system, version, before).map(({ path }) => path)
  expect(names('windows', '1.6.0', '1.5.0')).toContain('/docs/playlists-and-channels')
  expect(names('windows', '1.6.0', '1.5.0')).not.toContain('/docs/videos-you-may-save')
  // Android 1.1.0 was never published, so what it had is new in the version after it.
  expect(names('android', '1.2.0', '1.0.0')).toContain('/docs/playlists-and-channels')
  expect(names('windows', '1.6.1', '1.6.0')).toEqual([])
})

test('shows a function once a version for the system has it, and never before it is built', () => {
  const published = { windows: '1.7.0', android: '1.0.0' }
  const since = { windows: '1.7.0', android: '1.2.0' }
  expect(hasSince(since, 'windows', published)).toBe(true)
  expect(hasSince(since, 'android', published)).toBe(false)
  expect(hasSince({ windows: '1.7.0' }, 'android', { ...published, android: '9.0.0' })).toBe(false)
  expect(hasSince({ ...since, ticket: 'GM-1' }, 'windows', published)).toBe(false)
  expect(hasSince({ ...since, ticket: 'GM-1' }, 'windows', published, true)).toBe(true)
})

test('names in the guides what stands in the apps', () => {
  const used = [...textIn('../src/content/guides').matchAll(/<Press>\s*([^<{]+?)\s*<\/Press>/g)]
  const names = new Set([...used.map(([, name]) => name!), ...allNames()])
  expect(names.size).toBeGreaterThan(80)
  const unknown = [...names].filter(
    (name) =>
      ![...OF_OTHERS, ...NAMES_TO_COME, ...NAMES_BEFORE].includes(name) && !app.includes(name),
  )
  expect(unknown).toEqual([])
  // Once the apps have a name, it is no longer one to come.
  expect(NAMES_TO_COME.filter((name) => app.includes(`'${name}'`))).toEqual([])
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
  // It looks different from a tip.
  expect(text()).toContain('class="problem"')
  expect(text()).toContain('class="sign"')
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
  const [fade, short, , touchFade, touchShort] = [...styles.matchAll(/--motion-\w+: (\d+)ms/g)].map(
    (match) => match[1],
  )
  const design = read('../../docs/design/README.md')
  expect(design).toContain(`Colours take ${fade} or ${touchFade} ms.`)
  expect(design).toContain(`What appears takes ${short} or ${touchShort} ms`)
})

test('lists what the apps do not have yet, to check it again later', () => {
  const list = readFileSync(path.join(import.meta.dirname, '../../docs/in-step.md'), 'utf8').split(
    '## To check again',
  )[1]!
  const listed = [...list.matchAll(/^\| (\w+) +\| (GM-\d+) /gm)].map(
    ([, name, ticket]) => `${name} ${ticket}`,
  )
  const planned = Object.entries(FUNCTIONS as Record<string, Since>).flatMap(
    ([name, { ticket }]) => (ticket ? [`${name} ${ticket}`] : []),
  )
  expect(listed.toSorted()).toEqual(planned.toSorted())
})
