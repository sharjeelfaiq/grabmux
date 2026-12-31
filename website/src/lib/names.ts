import type { FunctionName } from '@/lib/functions'
import { hasOn } from '@/lib/site'

/**
 * What the apps call a button or a page: before the new look, and since then. A name with several
 * steps is a list, such as Options and then Only a part. tests/content.test.tsx looks for each name
 * in the code of the apps.
 */
type Name = string | readonly string[]
const NAMES = {
  later: ['Add to queue', 'Later'],
  startAll: ['Start queue', 'Start all'],
  downloading: ['Next', 'Downloading'],
  options: ['More choices', 'Options'],
  subtitles: ['Subtitles', ['Options', 'Subtitles']],
  soundLanguage: ['Sound', ['Options', 'Language of the sound']],
  part: ['Save only a part', ['Options', 'Only a part']],
  song: ['Title and artist', ['Options', 'Title and artist']],
  split: [
    ['More choices', 'One file for each chapter'],
    ['Options', 'One file for each chapter'],
  ],
  fileType: [
    ['More choices', 'File type'],
    ['Options', 'File type'],
  ],
  sizeLimit: [
    ['More choices', 'Largest size'],
    ['Options', 'Largest file size'],
  ],
  extras: [
    ['More choices', 'Also save'],
    ['Options', 'Extra files'],
  ],
  preset: ['Presets', ['Options', 'Preset']],
  usualQuality: [
    ['Settings', 'Saving', 'Default quality'],
    ['Settings', 'Saving', 'Quality'],
  ],
  usualSubtitles: [
    ['Settings', 'Files', 'Subtitle languages'],
    ['Settings', 'Saving', 'Subtitles'],
  ],
  editPresets: [
    ['Settings', 'Saving', 'Presets'],
    ['Settings', 'Saving', 'Presets'],
  ],
  sponsors: [
    ['Settings', 'Files', 'Sponsor parts'],
    ['Settings', 'Saving', 'Sponsor parts'],
  ],
  fileNames: [
    ['Settings', 'Files'],
    ['Settings', 'Saving', 'Names and folders'],
  ],
  insideFile: [
    ['Settings', 'Files'],
    ['Settings', 'Saving', 'Inside the file'],
  ],
  linkFile: [
    ['Settings', 'App', 'Links from a text file'],
    ['Settings', 'Lists', 'Links from a text file'],
  ],
  backup: [
    ['Settings', 'App', 'Move to another device'],
    ['Settings', 'Lists', 'Move to another device'],
  ],
  untested: [
    ['Settings', 'Internet', 'Try untested websites'],
    ['Settings', 'Internet', 'Try untested websites'],
  ],
  speed: [
    ['Settings', 'Internet', 'Speed limit'],
    ['Settings', 'Internet', 'Speed limit'],
  ],
  pieces: [
    ['Settings', 'Internet', 'Several pieces at once'],
    ['Settings', 'Internet', 'Proxy and connection', 'Load several pieces at once'],
  ],
  proxy: [
    ['Settings', 'Internet', 'Proxy'],
    ['Settings', 'Internet', 'Proxy and connection'],
  ],
  signIns: [
    ['Settings', 'Sign-ins'],
    ['Settings', 'App', 'Sign-ins'],
  ],
  notifications: [
    ['Settings', 'Saving', 'Notifications'],
    ['Settings', 'App', 'Notifications'],
  ],
  versions: [
    ['Settings', 'App'],
    ['Settings', 'App', 'Updates and versions'],
  ],
  feedback: [
    ['Settings', 'App', 'Feedback'],
    ['Settings', 'Help', 'Feedback'],
  ],
  follow: ['Keep this list', 'Follow this channel'],
  following: ['Lists you keep', ['Downloading', 'Following']],
  startLater: ['Start later', 'Start later'],
} as const satisfies Record<string, readonly [before: Name, since: Name]>

export type NameKey = keyof typeof NAMES

/**
 * Names that the tickets have decided and the code of the apps does not have yet. When an app calls
 * something differently in the end, change it in the guide and take it out here.
 */
export const NAMES_TO_COME: readonly string[] = [
  // GM-329, 333, 338, 341, 342 and 343
  'Send in WhatsApp',
  'For status',
  'Copy for WhatsApp',
  'For WhatsApp',
  // GM-523, 524 and 545
  'Receive',
  'From this phone',
  // GM-567 and 568
  'Allow in Windows',
  'Send to a device',
  'Nearby',
  'From Saved',
  'In the picture',
  // GM-335
  'Save two at once from different sites',
  // GM-575
  'Apps',
  // GM-574
  'Google Drive',
  // GM-573
  'Notification sound',
]
/** Names that only the versions before the new look have. The apps in this repository are newer. */
export const NAMES_BEFORE: readonly string[] = [
  'Save only a part',
  'Start queue',
  'Change list',
  'More choices',
  'Copied links',
  'Largest size',
  'Also save',
  'Several pieces at once',
  'Keep this list',
  'Lists you keep',
]

const steps = (name: Name) => (typeof name === 'string' ? [name] : [...name])

/** The steps to it in the published apps. The second one is there only while the phone has another way. */
export function wayIn(key: NameKey): { steps: string[]; onPhone?: string[] } {
  const [before, since] = NAMES[key]
  const isNew = { windows: hasOn('windows', 'look'), android: hasOn('android', 'look') }
  if (isNew.windows === isNew.android || String(before) === String(since))
    return { steps: steps(isNew.windows ? since : before) }
  return isNew.android
    ? { steps: steps(before), onPhone: steps(since) }
    : { steps: steps(since), onPhone: steps(before) }
}

/** Every step that a page can name, for the tests. */
export const allNames = () => [...new Set(Object.values(NAMES).flat(2).map(String))]

/** For a sentence that is only true for one of the two looks. */
export const isOldLook = (name: FunctionName = 'look') =>
  !hasOn('windows', name) && !hasOn('android', name)
