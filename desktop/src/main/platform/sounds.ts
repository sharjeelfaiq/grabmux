import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { DeviceSounds } from '@shared/messages/sounds'
import { askQuiet } from '../app/quiet'

const ENDING = '.wav'
/** Those that go on for a long time. */
const LONG = /^(alarm|ring)\d/i

/** As Electron says it where its own window is not running yet. */
const isPackaged = !process.defaultApp

/** Window tests have a folder of their own, because each version of Windows has other sounds. */
const folder = () =>
  (!isPackaged && process.env['GRABMUX_TEST_SOUNDS']) ||
  join(process.env['SystemRoot'] ?? 'C:\\Windows', 'Media')

/** Windows has them as files, whose names say what they are. */
async function filesOnDevice(): Promise<{ name: string; file: string }[]> {
  const files = await readdir(folder(), { withFileTypes: true }).catch(() => [])
  return files
    .filter((file) => file.isFile() && file.name.toLowerCase().endsWith(ENDING))
    .map(({ name: file }) => ({ name: file.slice(0, -ENDING.length), file }))
    .filter(({ name }) => !LONG.test(name))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Only for one of these names, so that the page reaches no other file. */
export async function soundOnDevice(name: string): Promise<string | null> {
  const found = (await filesOnDevice()).find((one) => one.name === name)
  return found ? join(folder(), found.file) : null
}

/** Windows has no place where the user could set another sound for an app like this one. */
export async function lookAtSounds(): Promise<DeviceSounds> {
  const [files, quiet] = await Promise.all([filesOnDevice(), askQuiet(isPackaged)()])
  const device = files.map(({ name }) => name)
  return { device, outside: [], silence: quiet === 'quiet' ? 'do-not-disturb' : null }
}

/** Grabmux plays its sounds itself, and looks at the choice each time. */
export const applySound: (choice: string, isPressed: boolean) => Promise<void> = () =>
  Promise.resolve()
