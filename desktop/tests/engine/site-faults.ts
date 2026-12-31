import type { FailureKind } from '../../../shared/src/facts/problems/failures'
import { SECONDS } from './stand-in-media'

/** What a made-up site does with one request for a file. A number is the code of an error. */
export type Answer =
  | 'right'
  | 'slow'
  | 'breaks off'
  | 'goes silent'
  /** Ends in the middle as if that were all, and never said how much there is. */
  | 'ends early'
  /** The same address suddenly has another video. */
  | 'another video'
  | 'half of another video'
  /** Sends the whole file although only the rest was asked for. */
  | 'begins again'
  | 'web page'
  | number

export interface StatedVideo {
  duration?: number | null
  formats: Record<string, unknown>[]
}

export interface SiteFault {
  /** What the site states wrongly before the download. */
  states?: (info: StatedVideo) => void
  /** What it does when a file is asked for. The first time is 0. */
  answers?: (time: number) => Answer
  /** Each of these is a true end. Anything else is a fault of Grabmux. */
  ends: 'saved' | FailureKind[]
  /** For a site that nobody tested, which has words of its own. */
  endsOnUntested?: FailureKind[]
}

const once = (answer: Answer) => (time: number) => (time === 0 ? answer : 'right')
const always = (answer: Answer) => () => answer
const sizes = (factor: number) => (info: StatedVideo) => {
  for (const format of info.formats) {
    for (const key of ['filesize', 'filesize_approx']) {
      if (format[key]) format[key] = Math.round(Number(format[key]) * factor)
    }
  }
}
const lengths = (factor: number) => (info: StatedVideo) => {
  if (info.duration) info.duration = SECONDS * factor
}

/** What sites do wrong, by its name. */
export const SITE_FAULTS: Record<string, SiteFault> = {
  'does everything right': { ends: 'saved' },
  'states a length that is too long': { states: lengths(1.5), ends: 'saved' },
  'states a length that is too short': { states: lengths(0.6), ends: 'saved' },
  'states no length': { states: (info) => void (info.duration = null), ends: 'saved' },
  'states a size that is too large': { states: sizes(40), ends: 'saved' },
  'states a size that is too small': { states: sizes(0.1), ends: 'saved' },
  'states another format': {
    states: ({ formats }) => {
      for (const format of formats) {
        if (/^(avc|h264)/.test(String(format['vcodec']))) format['vcodec'] = 'vp09.00.31.08'
      }
    },
    ends: 'saved',
  },
  'sends slowly': { answers: always('slow'), ends: 'saved' },
  'breaks off once': { answers: once('breaks off'), ends: 'saved' },
  'breaks off again and again': { answers: always('breaks off'), ends: ['network'] },
  'goes silent once': { answers: once('goes silent'), ends: 'saved' },
  'goes silent for good': { answers: always('goes silent'), ends: ['network'] },
  'is busy once': { answers: once(503), ends: 'saved' },
  'is busy for good': { answers: always(503), ends: ['server'] },
  'refuses the file': { answers: always(403), ends: ['refused'] },
  'does not have the file': { answers: always(404), ends: ['refused'] },
  'asks to slow down': { answers: always(429), ends: ['rate-limit'] },
  'ends early without a word': { answers: always('ends early'), ends: ['check', 'merge'] },
  'sends a web page': {
    answers: always('web page'),
    ends: ['server'],
    endsOnUntested: ['no-video'],
  },
  'begins again when asked for the rest': {
    answers: (time) => (time === 0 ? 'breaks off' : 'begins again'),
    ends: 'saved',
  },
  'has another video after a break': {
    answers: (time) => (time === 0 ? 'breaks off' : 'another video'),
    // Then it is that one, from start to end.
    ends: 'saved',
  },
  'has another video after every break': {
    answers: (time) => (time % 2 === 0 ? 'breaks off' : 'half of another video'),
    ends: ['server', 'network'],
  },
}
