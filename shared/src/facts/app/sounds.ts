/** Grabmux has only these two, so that people learn what they mean. */
export type Sound = 'saved' | 'needs-you'

/** In shared/sounds/raw/. Android allows only such names, and the folder has the name that it wants. */
export const SOUND_FILES: Record<Sound, string> = {
  saved: 'grabmux_saved.wav',
  'needs-you': 'grabmux_needs_you.wav',
}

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
