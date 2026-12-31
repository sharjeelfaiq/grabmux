import type { AppName, AppFunction } from '@shared/facts/app/function-parts'
import { FUNCTION_GROUPS } from '@shared/facts/app/function-parts'
import { aboutFunction, FUNCTION_IDS, type FunctionId } from '@shared/facts/app/functions'
import { OTHER_WORDS } from '@shared/facts/guide/function-words'
import { HOW_TO, type HowTo } from '@shared/facts/guide/how-to'
import type { HomePart } from '@shared/ui/app/app-store'
import { SETTINGS_GROUPS, type SettingsGroup } from '@shared/ui/settings/settings-choices'
import { useGuideStore } from './guide-store'

export const WHAT_IT_CAN_DO = 'What Grabmux can do'
export const SEARCH_EXAMPLE = 'Search, for example mp3'
export const HOW_IT_WORKS = 'How it works, in your browser'
export const NOTHING_FOUND = 'No function has these words. Try another word.'
const NEW = 'New in this version'

/** Where a function is, if the app can go there without a video. */
export type Place =
  | { to: 'setting'; group: SettingsGroup; line: string }
  | { to: 'part'; part: HomePart }
  /** Each app opens these in its own way. */
  | { to: 'following' | 'statuses' | 'search' | 'sites' | 'apps' }

interface Row {
  id: FunctionId
  name: string
  text: string
  /** How to get there, or null when the place says enough. */
  steps: HowTo | null
  /** In words, for a line in Settings. */
  where: string | null
  place: Place | null
  /** What the button to that place says. */
  open: string
}

const isGroup = (name: string | undefined): name is SettingsGroup =>
  SETTINGS_GROUPS.some((group) => group === name)

export function placeOf(id: FunctionId, app: AppName): Place | null {
  const [first, second, line] = aboutFunction(id)[app]?.steps ?? []
  if (id === 'follow') return { to: 'following' }
  if (id === 'sites') return { to: 'sites' }
  if (id === 'appsPage') return { to: 'apps' }
  // These lines open something else at once: the browser, and on the phone the Share menu.
  if (id === 'help' || (id === 'friend' && app === 'phone')) return null
  if (first === 'Settings' && isGroup(second) && line) return { to: 'setting', group: second, line }
  if (first === 'Saved') return { to: 'part', part: 'saved' }
  if (first === 'Downloading') return { to: 'part', part: 'downloading' }
  if (first === 'Statuses') return { to: 'statuses' }
  // On Windows its field is always on top.
  if (first === 'Search') return { to: 'search' }
  return null
}

const buttonOf = (place: Place | null): string => {
  switch (place?.to) {
    case 'setting':
      return 'Open in Settings'
    case 'part':
      return place.part === 'saved' ? 'Open Saved' : 'Open Downloading'
    case 'following':
      return 'Open Following'
    case 'statuses':
      return 'Open Statuses'
    case 'search':
      return 'Open Search'
    case 'sites':
      return 'Open the list'
    case 'apps':
      return 'Open Apps'
    default:
      return ''
  }
}

function stepsFor(id: FunctionId, app: AppName): HowTo | null {
  const how = HOW_TO[id]
  if (!how) return null
  return 'windows' in how ? how[app] : how
}

function rowOf(id: FunctionId, app: AppName): Row {
  const { name, text } = aboutFunction(id)
  const place = placeOf(id, app)
  const where = place?.to === 'setting' ? `In Settings, under ${place.group}.` : null
  return { id, name, text, steps: stepsFor(id, app), where, place, open: buttonOf(place) }
}

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}-]+/u)
    .filter(Boolean)

/** Whether every typed word begins a word that people use for it. */
export function hasWords(id: FunctionId, typed: string): boolean {
  const { name, text }: AppFunction = aboutFunction(id)
  const known = wordsIn(`${name} ${text} ${OTHER_WORDS[id] ?? ''}`)
  return wordsIn(typed).every((word) => known.some((one) => one.startsWith(word)))
}

/** The page What Grabmux can do: everything that this app has, in groups. */
export function useFunctionList(app: AppName) {
  const { words, type, open, toggle, fresh } = useGuideStore()
  const there = FUNCTION_IDS.filter((id) => aboutFunction(id)[app] && hasWords(id, words))
  const isNew = (id: FunctionId) => fresh.includes(id)
  const groups = [
    { title: NEW, ids: there.filter(isNew) },
    ...Object.entries(FUNCTION_GROUPS).map(([group, title]) => ({
      title: title as string,
      ids: there.filter((id) => aboutFunction(id).group === group && !isNew(id)),
    })),
  ]
  return {
    words,
    type,
    groups: groups
      .filter(({ ids }) => ids.length > 0)
      .map(({ title, ids }) => ({
        title,
        rows: ids.map((id) => ({
          ...rowOf(id, app),
          isOpen: open === id,
          toggle: () => toggle(id),
        })),
      })),
  }
}
export type FunctionRow = ReturnType<typeof useFunctionList>['groups'][number]['rows'][number]
