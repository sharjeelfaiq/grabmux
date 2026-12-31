// Looks into yt-dlp's public project for what docs/breakages.json does not have yet. It only reads,
// from GitHub and never from a video site. Whatever strangers wrote there is shown to a person as
// text, and nothing acts on it.
import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { plain } from '../src/main/outside/plain'
import { isOpen, type BreakageList } from './breakage-list'

const API = 'https://api.github.com'
const PROJECT = 'yt-dlp/yt-dlp'
const PAGE = 100
/** GitHub shows no more results of a search than this many pages. */
const PAGES = 10
const LONGEST = 140

type Read = (address: string) => Promise<unknown>
interface Entry {
  number: number
  title: string
  created_at: string
}
interface Commit {
  sha: string
  commit: { message: string; committer: { date: string } }
}
interface Release {
  tag_name: string
  /** The time of the last change in it. */
  created_at: string
}

/** Without a key: what is public needs none, and so nothing can be written. */
const readGitHub: Read = async (address) => {
  const response = await fetch(address, { headers: { 'User-Agent': 'Grabmux' } })
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status}. After 403 or 429, wait an hour.`)
  }
  return response.json()
}

/** The names that a title or a commit uses. Some are also the beginning of other words. */
const WORDS: Partial<Record<(typeof SITE_IDS)[number], RegExp>> = {
  x: /twitter|\bx\.com\b/i,
  kick: /\bkick\b/i,
}
const siteIn = (text: string) =>
  SITE_IDS.find((site) => (WORDS[site] ?? new RegExp(site, 'i')).test(text))

const CLOSES = /\b(?:closes|fixes) (?:#|https:\/\/github\.com\/yt-dlp\/yt-dlp\/issues\/)(\d+)/gi

const shown = (text: string) => plain(text).slice(0, LONGEST)

async function allPages<T>(read: Read, address: string, items: (page: unknown) => T[]) {
  const found: T[] = []
  for (let page = 1; page <= PAGES; page++) {
    const some = items(await read(`${API}/${address}&per_page=${PAGE}&page=${page}`))
    found.push(...some)
    if (some.length < PAGE) return { found, isAll: true }
  }
  return { found, isAll: false }
}

/** What a person has to judge, as text. `since` is a day. */
export async function news(
  list: BreakageList,
  since: string,
  read: Read = readGitHub,
): Promise<string> {
  if (!/^\d{4}-\d\d-\d\d$/.test(since)) throw new Error('--since needs a day like 2026-12-01')
  const known = new Set(
    list.breakages
      .flatMap(({ reports, repairs }) => [...reports, ...repairs.map(({ link }) => link)])
      .map((link) => Number(link.split('/').at(-1))),
  )
  const unfinished: string[] = []
  const lines = (title: string, found: string[], isAll = true) => {
    if (!isAll) unfinished.push(title)
    return `${title}\n${found.map((line) => `  ${line}`).join('\n') || '  nothing'}`
  }
  const search = async (title: string, words: string) => {
    const query = encodeURIComponent(`repo:${PROJECT} created:>=${since} ${words}`)
    const { found, isAll } = await allPages(
      read,
      `search/issues?q=${query}&sort=created&order=asc`,
      (page) => (page as { items: Entry[] }).items,
    )
    const own = found.flatMap(({ number, title, created_at }) => {
      const site = siteIn(title)
      if (!site || known.has(Number(number))) return []
      return [`${shown(created_at)}  ${SITES[site]}  #${Number(number)}  ${shown(title)}`]
    })
    return lines(title, own, isAll)
  }

  const reports = await search('New reports', 'is:issue label:site-bug')
  const proposals = await search('Proposed repairs', 'is:pr is:open')
  const commits = await allPages(
    read,
    `repos/${PROJECT}/commits?since=${since}T00:00:00Z`,
    (page) => page as Commit[],
  )
  const repairs = commits.found.flatMap(({ sha, commit: { message, committer } }) => {
    const [title = ''] = message.split('\n')
    const site = siteIn(title)
    if (!site) return []
    const closed = [...message.matchAll(CLOSES)].map(([, id]) => `#${id}`)
    const ends = closed.length > 0 ? `  (for ${closed.join(', ')})` : ''
    const id = shown(sha).slice(0, 9)
    return [`${shown(committer.date)}  ${SITES[site]}  ${id}  ${shown(title)}${ends}`]
  })
  // A version is named after its day, and a Preview after its time too.
  const versions = async (project: string) => {
    const releases = (await read(`${API}/repos/${project}/releases?per_page=${PAGE}`)) as Release[]
    return releases.filter(({ tag_name }) => tag_name.slice(0, 10).replaceAll('.', '-') >= since)
  }
  const stable = await versions(PROJECT)
  const previews = await versions(`${PROJECT}-nightly-builds`)
  const parts = [
    `yt-dlp's project since ${since}. Read the pages themselves before you write a line.`,
    reports,
    proposals,
    lines('Repairs that were taken', repairs, commits.isAll),
    lines(
      'Stable versions',
      stable.map(({ tag_name, created_at }) => `${shown(created_at)}  ${shown(tag_name)}`),
    ),
    lines(
      'Preview versions',
      previews.map(({ tag_name }) => shown(tag_name)),
    ),
    lines(
      'Still open in the list, look at them again',
      list.breakages
        .filter(isOpen)
        .map(({ site, reports, note }) => `${SITES[site]}  ${reports[0] ?? 'no report'}  ${note}`),
    ),
  ]
  if (unfinished.length > 0)
    parts.push(`Not everything was read: ${unfinished.join(', ')}. Use --since.`)
  return parts.join('\n\n')
}
