import { PROBLEMS, textOf } from '@/content/problems'
import { GROUPS, type GroupId, type Guide } from '@/content/guide'
import { DOWNLOADING } from '@/content/guides/downloading'
import { SAVE } from '@/content/guides/save'
import { SAVED } from '@/content/guides/saved'
import { START } from '@/content/guides/start'
import { AI, TERMINAL } from '@/content/guides/without-window'
import { compareVersions } from '../../../../shared/src/backend/engines/version'
import { FUNCTIONS, type FunctionName, type Since, type System } from '@/lib/functions'
import { has } from '@/lib/site'

/** Every guide, also those about functions that are not published yet. */
export const ALL_GUIDES: readonly Guide[] = [
  ...START,
  ...SAVE,
  ...DOWNLOADING,
  ...SAVED,
  ...TERMINAL,
  ...AI,
]
/** Those that a reader sees: a published version has what they explain. */
export const guides = ALL_GUIDES.filter(({ functions }) => has(functions[0]))

export const pathOf = (id: string) =>
  id === '' ? '/docs' : id.startsWith('/') ? id : `/docs/${id}`
export const sectionsOf = ({ sections }: Guide) =>
  sections.filter(({ needs }) => needs === undefined || has(needs))

export interface Entry {
  path: string
  name: string
  /** Other words for the search. */
  words: string
  /** The function that a guide explains. */
  needs?: FunctionName
}

/** The pages about problems. They are older than the docs and keep their addresses. */
const PROBLEM_PAGES: Entry[] = [
  {
    path: '/docs/messages',
    name: 'What the messages mean',
    words:
      'error failed message problem private removed region full drive proxy network not saved why help',
  },
  {
    path: '/help/bot-check',
    name: textOf('bot-check').title,
    words: 'bot check proof robot captcha blocked youtube not a bot vpn paused',
  },
  {
    path: '/sites',
    name: 'Which sites work',
    words:
      'youtube tiktok facebook instagram x twitter reddit vimeo dailymotion twitch kick pinterest snapchat linkedin bluesky soundcloud bandcamp mixcloud supported',
  },
  {
    path: '/reliability',
    name: 'Test results',
    words: 'reliability tested how many videos work success rate quote',
  },
  {
    path: '/docs/report-a-problem',
    name: 'Report a problem',
    words: 'bug feedback contact support log form wish suggest feature request github',
  },
]

/** The side bar: each group with its pages, in the order in which "before" and "next" lead through them. */
export const menu: { group: GroupId; name: string; entries: Entry[] }[] = (
  Object.keys(GROUPS) as GroupId[]
)
  .map((group) => ({
    group,
    name: GROUPS[group],
    entries:
      group === 'problems'
        ? PROBLEM_PAGES
        : guides
            .filter((guide) => guide.group === group)
            .map((guide) => ({
              path: pathOf(guide.id),
              name: guide.short ?? guide.name,
              needs: guide.functions[0],
              words: [
                guide.name,
                guide.words,
                ...sectionsOf(guide).map(({ heading }) => heading ?? ''),
              ]
                .join(' ')
                .toLowerCase(),
            })),
  }))
  .filter(({ entries }) => entries.length > 0)

const inOrder = menu.flatMap(({ entries }) => entries)

/** The pages before and after this one. */
export function besides(path: string): { before?: Entry | undefined; next?: Entry | undefined } {
  const place = inOrder.findIndex((entry) => entry.path === path)
  return place < 0 ? {} : { before: inOrder[place - 1], next: inOrder[place + 1] }
}

/** The group and name for the folded side bar of a phone. */
export function placeOf(path: string): { group: string; name: string } | undefined {
  for (const { name: group, entries } of menu) {
    const entry = entries.find((one) => one.path === path)
    if (entry) return { group, name: entry.name }
  }
  // The pages about single messages stand below the list of all of them.
  return path.startsWith('/help/') ? { group: GROUPS.problems, name: 'Messages' } : undefined
}

/** What helps next, without the pages that no published version needs. */
export function relatedOf({ related }: Guide): { path: string; name: string }[] {
  return related.flatMap((id) => {
    const path = pathOf(id)
    if (path.startsWith('/help/')) {
      const kind = path.slice('/help/'.length) as Parameters<typeof textOf>[0]
      return PROBLEMS.includes(kind) ? [{ path, name: textOf(kind).title }] : []
    }
    const guide = guides.find((one) => pathOf(one.id) === path)
    if (guide) return [{ path, name: guide.name }]
    const name = OTHER_PAGES[path] ?? PROBLEM_PAGES.find((one) => one.path === path)?.name
    return name ? [{ path, name }] : []
  })
}
const OTHER_PAGES: Record<string, string> = { '/terms': 'Terms', '/privacy': 'Privacy' }

/**
 * The parts of the page Help had these names before the docs. /help leads to /docs, and the browser
 * takes the name along, so each of them still has to be there.
 */
export const OLD_PLACES: Record<string, string> = {
  'first-video': '',
  where: 'find-your-files',
  'which-videos': 'videos-you-may-save',
  quality: 'quality-and-format',
  queue: 'save-several-videos',
  subtitles: 'subtitles',
  continue: 'continue-a-download',
  lists: 'playlists-and-channels',
  part: 'part-of-a-video',
  streams: 'live-streams',
  statuses: 'whatsapp-statuses',
  phone: 'pc-and-phone',
  install: 'install-on-windows',
  website: 'app-or-website',
  messages: '/docs/messages',
}

/**
 * The guides about what a version brought: what is in it and was not in the one before, for the same
 * system (GM-337). A version that was never published counts for the next one.
 */
export const guidesOfVersion = (system: System, version: string, before: string | undefined) =>
  guides
    .filter(({ functions }) =>
      functions.some((name) => {
        const { [system]: first, ticket }: Since = FUNCTIONS[name]
        return (
          first !== undefined &&
          !ticket &&
          compareVersions(version, first) >= 0 &&
          (before === undefined || compareVersions(before, first) < 0)
        )
      }),
    )
    .map((guide) => ({ path: pathOf(guide.id), name: guide.short ?? guide.name }))
