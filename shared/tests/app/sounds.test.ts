import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { soundFile } from '../../scripts/make-sounds.ts'
import { MOMENTS, SOUND_FILES, type Sound } from '../../src/facts/app/sounds.ts'

const top = join(import.meta.dirname, '../../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')
const codeIn = (folder: string) =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('sounds.ts'))
    .map((file) => read(join(folder, file)))
    .join('\n')

const SOUNDS = Object.keys(SOUND_FILES) as Sound[]
const HEADER = 44
const valuesOf = (file: Buffer) =>
  Array.from({ length: (file.length - HEADER) / 2 }, (_, i) => file.readInt16LE(HEADER + i * 2))
const kept = (sound: Sound) => readFileSync(join(top, 'shared/sounds/raw', SOUND_FILES[sound]))

it('has the same moments and sounds as the table of the design', () => {
  const part = read('docs/design/README.md').split('## Sound\n')[1]!.split('\n## ')[0]!
  const rows = [...part.matchAll(/^\| (?!What happens|-)(.+?) +\| (.+?) +\| (.+?) +\|$/gm)]
  const names: Record<string, Sound | null> = {
    Saved: 'saved',
    'Needs you': 'needs-you',
    None: null,
  }
  const table = Object.fromEntries(rows.map(([, moment, sound]) => [moment, names[sound!]]))
  expect(table).toEqual(MOMENTS)
})

it('knows no moment that never comes', () => {
  const code = codeIn('shared/src') + codeIn('desktop/src') + codeIn('mobile/src')
  expect(Object.keys(MOMENTS).filter((moment) => !code.includes(`'${moment}'`))).toEqual([])
})

it.each(SOUNDS)('has the sound "%s" as the script draws it', (sound) => {
  const drawn = valuesOf(soundFile(sound))
  const values = valuesOf(kept(sound))
  expect(kept(sound).subarray(0, HEADER)).toEqual(soundFile(sound).subarray(0, HEADER))
  // Another processor may round a value in another way.
  expect(values.filter((value, i) => Math.abs(value - drawn[i]!) > 1)).toEqual([])
})

it.each(SOUNDS)('begins and ends "%s" softly, within a second', (sound) => {
  const values = valuesOf(kept(sound))
  expect(values.length / 44_100).toBeLessThan(1)
  const loudest = Math.max(...values.map(Math.abs))
  expect(loudest / 32_767).toBeCloseTo(10 ** (-9 / 20), 2)
  const edges = [...values.slice(0, 40), ...values.slice(-400)].map(Math.abs)
  expect(Math.max(...edges)).toBeLessThan(loudest / 50)
})

it('adds less than 200 KB to each app', () => {
  const bytes = SOUNDS.reduce((sum, sound) => sum + kept(sound).length, 0)
  expect(bytes).toBeLessThan(200_000)
})
