import type { FunctionId } from '@shared/facts/app/functions'

export type HowTo = readonly [string, string] | readonly [string, string, string]
type Both = Record<'windows' | 'phone', HowTo>

const PASTE = 'Paste the link of a video.'
const MENU = 'Open Saved, and press the three dots below a video.'
const option = (name: string): HowTo => [PASTE, 'Press Options.', `Press ${name}.`]

/**
 * How to get to a function that has no line of its own in Settings, in two or three short steps (GM-338).
 * Those with such a line need none, because the app opens it.
 */
export const HOW_TO: Partial<Record<FunctionId, HowTo | Both>> = {
  save: [
    'Copy the link of a video in your browser or in an app.',
    'Press Paste.',
    'Press Download.',
  ],
  share: [
    'Press Share in YouTube, another app or your browser.',
    'Choose Grabmux. A small panel opens above the other app.',
    'Press Download, and go on where you were.',
  ],
  openInGrabmux: [
    'Open grabmux.app in your browser.',
    'Paste the link of a video there.',
    'Press Open in Grabmux.',
  ],
  search: {
    windows: ['Type some words into the field on top.', 'Press a saved video, or Search YouTube.'],
    phone: [
      'Press the magnifier on top.',
      'Type some words.',
      'Press a saved video, or Search YouTube.',
    ],
  },
  iconMenu: [
    'Hold the icon of Grabmux on your home screen.',
    'Press Paste, Statuses or Downloading.',
  ],
  largerWindow: [
    'Hold Ctrl, and press + or −.',
    'Ctrl and 0 brings the normal size back.',
    'Grabmux keeps the size for the next start.',
  ],
  audio: [PASTE, 'Press Audio only. For MP3, press Options and File type.', 'Press Download.'],
  soundLanguage: option('Language of the sound'),
  sizeLimit: option('Largest file size'),
  part: option('Only a part'),
  split: option('One file for each chapter'),
  subtitles: option('Subtitles'),
  extras: option('Extra files'),
  ownName: option('Name'),
  lists: [
    'Paste the link of a playlist, a channel or a profile.',
    'Choose the videos that you want.',
    'Press Download.',
  ],
  follow: [
    'Paste the link of a channel, a playlist or a profile.',
    'Press Follow this channel.',
    'Choose how often Grabmux looks for new videos.',
  ],
  streams: [
    'Paste the link of a stream.',
    'Press Record from now. For one that starts later, press Wait and record.',
  ],
  statuses: [
    'Watch a status in WhatsApp first.',
    'Press Statuses at the bottom.',
    'Open a status, and press Save.',
  ],
  queue: [
    PASTE,
    'Press Later, and do the same with other links.',
    'Press Start all in Downloading.',
  ],
  linkFile: [
    'Copy several links, each on its own line.',
    'Press Paste.',
    'For a text file with links, go to Settings, Lists.',
  ],
  startLater: [
    'Collect videos with Later.',
    'In Downloading, press the three dots beside Next.',
    'Press Start later, and choose a time.',
  ],
  continue: [
    'Open Downloading.',
    'Press Unfinished downloads. The line is there when a download was interrupted.',
    'Press Continue.',
  ],
  goesOn: [
    'Press Download.',
    'Open another app, or turn the screen off.',
    'Grabmux says how far it is in a notification.',
  ],
  statusBar: [
    'Press Download. The phone needs Android 16.',
    'Open another app. The percentage is at the top of the screen.',
    'To switch it off, open Settings, then App.',
  ],
  savedVideos: [
    'Open Saved. The newest video is the first.',
    'Press the picture to watch it, or the three dots below it for everything else.',
  ],
  watch: ['Open Saved.', 'Press the picture of a video.'],
  oldestFirst: [
    'Open Saved. With more than eight files it has a button for the order.',
    'Press it, and choose Oldest first.',
  ],
  shuffle: [
    'Open Saved, and press the picture of a video.',
    'Press Options.',
    'Choose Shuffle under After the video.',
  ],
  watchSubtitles: [
    'Open Saved, and press the picture of a video.',
    'Press Options.',
    'Choose a language under Subtitles.',
  ],
  watchOn: ['Open Saved.', 'Press the picture of a video that you stopped.'],
  listen: [MENU, 'Press Listen only.'],
  favourites: {
    windows: [
      'Open Saved, and press the picture of a video.',
      'Press the heart, or the key H.',
      'Press Favourites in Saved to see them all.',
    ],
    phone: [
      'Open Saved, and press the picture of a video.',
      'Tap the video twice, or press the heart.',
      'Press Favourites in Saved to see them all.',
    ],
  },
  googleDrive: {
    windows: ['Open Settings, then Saving.', 'Press Save to.', 'Press Use Google Drive.'],
    phone: [
      MENU,
      'Press Send, then Google Drive. It is there if its app is on your phone.',
      'Choose the account and the folder, and press Save.',
    ],
  },
  several: {
    windows: [
      'Open Saved and click a picture while you hold Ctrl.',
      'Click the others. Shift takes all up to there, and Ctrl+A takes all.',
      'Choose in the dark line what to do with them.',
    ],
    phone: [
      'Open Saved and hold a picture.',
      'Drag on over the others, or tap them.',
      'Choose in the dark line what to do with them.',
    ],
  },
  collections: [MENU, 'Press Collections.', 'Choose one, or type a name for a new one.'],
  readText: [
    MENU,
    'Press Read the text.',
    'The words below the video stand first, and what is said comes after them.',
  ],
  searchTexts: {
    windows: [
      'Type words into the field where you paste links.',
      'Press a sentence below In the text. The video plays from there.',
      'Press a sentence below In the words below it to read them.',
    ],
    phone: [
      'Press Search, and type the words.',
      'Press a sentence below In the text. The video plays from there.',
      'Press a sentence below In the words below it to read them.',
    ],
  },
  send: {
    windows: [
      'Connect both to the same Wi-Fi.',
      'Under Saved, press the three dots and Send to phone.',
      'Open Grabmux on the phone, and press Send to PC there.',
    ],
    phone: [
      'Connect both to the same Wi-Fi.',
      'Open Grabmux on the PC, and press Send to phone there.',
      'Under Saved here, press the three dots and Send to PC.',
    ],
  },
  friend: {
    windows: ['Open Settings, and press Help.', 'Copy the sentence, or let a phone read the code.'],
    phone: [
      'Press Send Grabmux to a friend in Settings, under Help.',
      'Choose an app and a person.',
    ],
  },
  help: ['Open Settings, and press Help.', 'Press Help, or About and licences.'],
  notSaved: ['Open Saved.', 'Press Not saved above the videos.', 'Press Try again.'],
}
