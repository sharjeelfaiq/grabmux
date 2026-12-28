import { compareVersions } from '../../../shared/src/backend/engines/version.ts'

/**
 * Which function is in which version (GM-266, GM-337). The website is written ahead: a guide, a line or
 * a question about a function stays hidden until a published version has it. Change a number here if a
 * version gets another one.
 *
 * SHOW_ALL=1 builds the website as if everything were published. That is only for looking at it.
 */

/** The new look, and all that came after Windows 1.6.0 and Android 1.0.0. */
const NEXT = { windows: '1.7.0', android: '1.2.0' }
/** Android 1.1.0 was never published, so its functions come with the version after it. */
const SITES_AND_LISTS = { windows: '1.6.0', android: '1.1.0' }
const ALWAYS = { windows: '1.0.0', android: '1.0.0' }

export interface Since {
  windows?: string
  android?: string
  /** Not finished yet: the ticket that builds it. Take this out when the code is there. */
  ticket?: string
}

const onlyWindows = ({ windows }: { windows: string }): Since => ({ windows })
const onlyAndroid = ({ android }: { android: string }): Since => ({ android })
const planned = (ticket: string, since: Since = NEXT): Since => ({ ...since, ticket })

export const FUNCTIONS = {
  save: ALWAYS,
  quality: ALWAYS,
  subtitles: ALWAYS,
  queue: ALWAYS,
  continue: ALWAYS,
  copiedLink: { windows: '1.6.0', android: '1.0.0' },
  signIn: { windows: '1.6.0', android: '1.0.0' },
  fileDetails: { windows: '1.6.0', android: '1.0.0' },
  dataLimit: { windows: '1.6.0', android: '1.0.0' },
  mp3: { windows: '1.6.0', android: '1.0.0' },
  share: onlyAndroid(ALWAYS),

  sites: SITES_AND_LISTS,
  lists: SITES_AND_LISTS,
  follow: SITES_AND_LISTS,
  part: SITES_AND_LISTS,
  split: SITES_AND_LISTS,
  streams: SITES_AND_LISTS,
  soundLanguage: SITES_AND_LISTS,
  song: SITES_AND_LISTS,
  moreTypes: SITES_AND_LISTS,
  sizeLimit: SITES_AND_LISTS,
  extras: SITES_AND_LISTS,
  presets: SITES_AND_LISTS,
  sponsors: SITES_AND_LISTS,
  search: SITES_AND_LISTS,
  untested: SITES_AND_LISTS,
  linkFile: SITES_AND_LISTS,
  startLater: SITES_AND_LISTS,
  speed: SITES_AND_LISTS,
  proxy: SITES_AND_LISTS,
  fileNames: SITES_AND_LISTS,
  backup: SITES_AND_LISTS,
  reminder: SITES_AND_LISTS,
  stories: { windows: '1.6.0', android: '1.0.0' },
  statuses: onlyAndroid(SITES_AND_LISTS),

  look: NEXT,
  watch: NEXT,
  listen: NEXT,
  collections: NEXT,
  readText: NEXT,
  send: NEXT,
  followAlone: NEXT,
  sounds: NEXT,
  background: onlyWindows(NEXT),
  terminal: onlyWindows(NEXT),
  aiApps: onlyWindows(NEXT),

  storyPhotos: planned('GM-324'),
  swipe: planned('GM-303', onlyAndroid(NEXT)),
  sendInWhatsApp: planned('GM-329', onlyAndroid(NEXT)),
  photos: planned('GM-330'),
  searchText: planned('GM-331'),
  shareSheet: planned('GM-332', onlyAndroid(NEXT)),
  aiSearch: planned('GM-333', onlyWindows(NEXT)),
  rename: NEXT,
  twoAtOnce: planned('GM-335'),
  whatItCanDo: planned('GM-338'),
  subtitlesWhileWatching: planned('GM-341'),
  goOnWatching: planned('GM-341'),
  keepWorking: planned('GM-342'),
  giveGrabmux: planned('GM-343'),
  iconMenu: onlyAndroid(NEXT),
  favourites: planned('GM-328'),
} satisfies Record<string, Since>

export type FunctionName = keyof typeof FUNCTIONS
export type System = 'windows' | 'android'
export type Published = Record<System, string>

/** Whether the version that is published for this system has the function. */
export function hasSince(
  since: Since,
  system: System,
  published: Published,
  isAllShown = false,
): boolean {
  const first = since[system]
  if (first === undefined) return false
  if (isAllShown) return true
  return since.ticket === undefined && compareVersions(published[system], first) >= 0
}
