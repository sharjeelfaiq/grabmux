import { createHash } from 'node:crypto'
import { homedir } from 'node:os'

export const SYSTEM = 'Windows'
/** What downloads wait for when they must not cost data. */
export const CONNECTION = 'a connection without a data limit'
export const JS_RUNTIME = 'deno'
/** How long before the start of a stream the PC does not go to sleep. */
export const AWAKE_BEFORE_MS = 12 * 60 * 60 * 1000

const MAX_NAME = 200
// Many Windows programs cannot open paths of 260 characters or more.
const MAX_PATH = 255

export const nameRoom = (folder: string): number => Math.min(MAX_NAME, MAX_PATH - folder.length - 1)

export const nameLength = (text: string): number => text.length

export const sha256 = (text: string): Promise<string> =>
  Promise.resolve(createHash('sha256').update(text).digest('hex'))

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const home = homedir()
// The folder also appears with doubled backslashes, inside JSON.
const HOME = new RegExp([home.replaceAll('\\', '\\\\'), home].map(escape).join('|'), 'gi')

/** The home folder usually contains the user's name. */
export const hideHome = (line: string): string => line.replace(HOME, '%USERPROFILE%')
