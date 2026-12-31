/** What a sound can mean. There are only these two, so that people learn them. */
export type Sound = 'saved' | 'needs-you'

/** As Settings and Android call them. The second one is also heard when Grabmux waits for the user. */
export const SOUND_NAMES: Record<Sound, string> = { saved: 'Completed', 'needs-you': 'Failed' }

/**
 * How they can sound, in the order of Settings. Each has a file for both meanings in shared/sounds/raw/.
 * Android allows only names like grabmux_two_lines_saved.ogg, and the folder has the name that it wants.
 */
export const OWN_SOUNDS = [
  { id: 'two-lines', name: 'Two lines, one note' },
  { id: 'grab-mux', name: 'Grab-mux' },
  { id: 'the-catch', name: 'The catch' },
  { id: 'play-button', name: 'The play button' },
  { id: 'in-the-pocket', name: 'In the pocket' },
] as const
type OwnSound = (typeof OWN_SOUNDS)[number]['id']

/** For everybody who has not chosen. The build of the Android app reads it from this line too. */
export const DEFAULT_SOUND: OwnSound = 'two-lines'

/** Before the name of a sound that belongs to the device. It is one sound, so it is heard for both. */
const OF_DEVICE = 'device/'
export const deviceSound = (name: string): string => OF_DEVICE + name
/** Its name, or null for a sound of Grabmux. */
export const nameOnDevice = (choice: string): string | null =>
  choice.startsWith(OF_DEVICE) ? choice.slice(OF_DEVICE.length) : null

export const isSoundChoice = (choice: string): boolean =>
  !!nameOnDevice(choice) || OWN_SOUNDS.some(({ id }) => id === choice)

/** The name of a file of Grabmux, without its ending. */
export const soundFile = (id: string, sound: Sound): string =>
  `grabmux_${id}_${sound}`.replaceAll('-', '_')

/**
 * Every moment at which Grabmux says something outside its window, with its sound. Null is silent on
 * purpose. docs/design/README.md has the same table with the reasons, and a test compares them.
 */
export const MOMENTS = {
  'A download or a recording was saved': 'saved',
  'The whole queue was saved': 'saved',
  'A download was not saved': 'needs-you',
  'The queue ended, and some were not saved': 'needs-you',
  'The queue stopped': 'needs-you',
  'A planned stream was not recorded': 'needs-you',
  'A reminder is due': 'needs-you',
  'A followed list needs the user': 'needs-you',
  'Android lets nothing begin or go on until Grabmux is opened': 'needs-you',
  'A recording begins': null,
  'Downloads wait, and go on by themselves': null,
  'The queue pauses at the chosen time': null,
  'A video link was copied': null,
  'The window went beside the clock': null,
} as const satisfies Record<string, Sound | null>
export type Moment = keyof typeof MOMENTS
