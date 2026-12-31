import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import {
  DEFAULT_SOUND,
  deviceSound,
  isSoundChoice,
  MOMENTS,
  nameOnDevice,
  OWN_SOUNDS,
  soundFile,
  type Sound,
} from '../../src/facts/app/sounds.ts'

const top = join(import.meta.dirname, '../../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')
const codeIn = (folder: string) =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('sounds.ts'))
    .map((file) => read(join(folder, file)))
    .join('\n')

const FOLDER = join(top, 'shared/sounds/raw')
const FILES = OWN_SOUNDS.flatMap(({ id }) =>
  (['saved', 'needs-you'] as const).map((sound) => `${soundFile(id, sound)}.ogg`),
)

it('has the same moments and sounds as the table of the design', () => {
  const part = read('docs/design/README.md').split('## Sound\n')[1]!.split('\n## ')[0]!
  const rows = [...part.matchAll(/^\| (?!What happens|-)(.+?) +\| (.+?) +\| (.+?) +\|$/gm)]
  const names: Record<string, Sound | null> = {
    Completed: 'saved',
    Failed: 'needs-you',
    None: null,
  }
  const table = Object.fromEntries(rows.map(([, moment, sound]) => [moment, names[sound!]]))
  expect(table).toEqual(MOMENTS)
})

it('knows no moment that never comes', () => {
  const code = codeIn('shared/src') + codeIn('desktop/src') + codeIn('mobile/src')
  expect(Object.keys(MOMENTS).filter((moment) => !code.includes(`'${moment}'`))).toEqual([])
})

it('has a file for both meanings of each sound, and no others', () => {
  expect(readdirSync(FOLDER).sort()).toEqual([...FILES].sort())
})

it('has sounds of about a second, which add less than 300 KB to each app', () => {
  let bytes = 0
  for (const name of FILES) {
    const file = readFileSync(join(FOLDER, name))
    bytes += file.length
    expect(file.toString('latin1', 0, 4), name).toBe('OggS')
    const rate = file.readUInt32LE(file.indexOf('\x01vorbis', 0, 'latin1') + 12)
    // The last page says how many values there were.
    const length = Number(file.readBigUInt64LE(file.lastIndexOf('OggS', undefined, 'latin1') + 6))
    // The teller lets 1.1 seconds pass between two of them.
    expect(length / rate, name).toBeGreaterThan(0.5)
    expect(length / rate, name).toBeLessThan(1.05)
  }
  expect(bytes).toBeLessThan(300_000)
})

it('names the makers of each sound in the licences', () => {
  const licences = read('docs/licences.md')
  for (const { name } of OWN_SOUNDS) expect(licences).toContain(name)
})

it('tells the Android app which sound is the usual one', () => {
  const gradle = read('mobile/modules/grabmux-engine/android/build.gradle')
  const [, pattern] = /=~ \/(DEFAULT_SOUND.+)\/$/m.exec(gradle)!
  const [, found] = new RegExp(pattern!).exec(read('shared/src/facts/app/sounds.ts'))!
  expect(found).toBe(DEFAULT_SOUND)
})

it('knows a sound of the device by its name, and refuses what is neither', () => {
  expect(nameOnDevice(deviceSound('device/Argon'))).toBe('device/Argon')
  expect(nameOnDevice('the-catch')).toBeNull()
  const choices = ['the-catch', deviceSound('Windows Notify Email'), deviceSound(''), 'gone', '']
  expect(choices.map(isSoundChoice)).toEqual([true, true, false, false, false])
})
