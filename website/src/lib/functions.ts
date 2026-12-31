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
  ageLimit: SITES_AND_LISTS,
  fileDetails: { windows: '1.6.0', android: '1.0.0' },
  dataLimit: { windows: '1.6.0', android: '1.0.0' },
  mp3: { windows: '1.6.0', android: '1.0.0' },
  share: onlyAndroid(ALWAYS),
  theme: { windows: '1.4.0', android: '1.0.0' },
  /** Behind other apps and with the screen off. */
  goesOn: onlyAndroid(ALWAYS),
  notifications: { windows: '1.5.0', android: '1.0.0' },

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
  /** The shorter messages of GM-347. */
  newTexts: NEXT,
  watch: NEXT,
  listen: NEXT,
  collections: NEXT,
  readText: NEXT,
  send: NEXT,
  sendToPhone: planned('GM-523', onlyAndroid(NEXT)),
  sendAnywhere: planned('GM-567'),
  sendToPc: planned('GM-568'),
  sendAnyFile: planned('GM-524', onlyAndroid(NEXT)),
  several: NEXT,
  followAlone: NEXT,
  sounds: NEXT,
  background: onlyWindows(NEXT),
  /** Picture and next steps in the notification (GM-476), and the percentage beside the clock (GM-477). */
  noticeSteps: onlyAndroid(NEXT),
  statusBar: onlyAndroid(NEXT),
  /** What to do if the phone ends Grabmux. */
  phoneSteps: onlyAndroid(NEXT),
  terminal: onlyWindows(NEXT),
  aiApps: onlyWindows(NEXT),

  storyPhotos: NEXT,
  swipe: onlyAndroid(NEXT),
  /** A site states a wrong length, and the complete file is kept (GM-525). */
  completeFile: NEXT,
  otherStories: planned('GM-325'),
  shortDramas: planned('GM-240'),
  threads: planned('GM-563'),
  quickExact: planned('GM-537'),
  siteRepair: planned('GM-540'),
  sendInWhatsApp: planned('GM-329'),
  photos: planned('GM-330'),
  searchText: NEXT,
  shareSheet: onlyAndroid(NEXT),
  /** It stays open after Download until the user closes it. */
  panelStays: planned('GM-561', onlyAndroid(NEXT)),
  /** What AI apps can do since GM-333, and links from a text file in the terminal. */
  aiSearch: onlyWindows(NEXT),
  rename: NEXT,
  twoAtOnce: planned('GM-335'),
  whatItCanDo: NEXT,
  joinWhileSaving: planned('GM-539'),
  subtitlesWhileWatching: NEXT,
  goOnWatching: NEXT,
  keepWorking: NEXT,
  giveGrabmux: NEXT,
  searchByPicture: planned('GM-545'),
  searchByMeaning: planned('GM-546'),
  iconMenu: onlyAndroid(NEXT),
  /** The guide about all of them. swipe and mouse say what each app has. */
  touches: NEXT,
  /** Going back with the mouse, dropping links and the right click (GM-314, GM-480, GM-481). */
  mouse: onlyWindows(NEXT),
  /** The size that is kept, and the contrast themes of Windows. */
  larger: onlyWindows(NEXT),
  wallpaper: onlyAndroid(NEXT),
  tablet: onlyAndroid(NEXT),
  windows10: planned('GM-339', onlyWindows(NEXT)),
  store: planned('GM-340', onlyWindows(NEXT)),
  winget: planned('GM-219', onlyWindows(NEXT)),
  android8: planned('GM-552', onlyAndroid(NEXT)),
  languages: planned('GM-549'),
  rightToLeft: planned('GM-550'),
  websiteLanguages: planned('GM-551'),
  favourites: NEXT,
  /** Two quick taps anywhere on the picture. Windows keeps the key H. */
  doubleTapFavourite: planned('GM-565', onlyAndroid(NEXT)),
  /** One page in Settings with both apps, the terminal and the AI apps. */
  appsPage: planned('GM-575'),
  /** The Drive app of the user does the upload. Grabmux has no sign-in at Google. */
  googleDrive: planned('GM-574'),
  /** A pair of sounds from several: one for saved, one for needs you. */
  chooseSound: planned('GM-573'),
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
