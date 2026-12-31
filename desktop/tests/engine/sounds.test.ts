import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ffmpeg } from './local-video'

const FOLDER = join(import.meta.dirname, '../../../shared/sounds/raw')
const FILES = readdirSync(FOLDER)
/** What Windows plays with a notification unless the user chose something else. */
const USUAL = join(process.env['SystemRoot'] ?? '', 'Media', 'Windows Notify System Generic.wav')
const RATE = 44_100
/** Of play-sound.ts, in decibels. */
const QUIETER = 20 * Math.log10(0.75)

function valuesOf(file: string): Int16Array {
  const args = ['-v', 'error', '-i', file, '-ac', '1', '-ar', `${RATE}`, '-f', 's16le', '-']
  const bytes = execFileSync(ffmpeg, args)
  return new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
}

/** The loudest 0.4 seconds in decibels, which is how long an ear needs to judge a sound. */
function loudness(file: string): number {
  const values = valuesOf(file)
  const length = RATE * 0.4
  const powers: number[] = []
  for (let from = 0; from === 0 || from + length <= values.length; from += RATE / 20) {
    const part = values.slice(from, from + length)
    powers.push(part.reduce((sum, value) => sum + (value / 32_768) ** 2, 0) / length)
  }
  return 10 * Math.log10(Math.max(...powers))
}

it('has sounds that begin and end softly, without a click', () => {
  for (const name of FILES) {
    const values = valuesOf(join(FOLDER, name)).map(Math.abs)
    const loudest = Math.max(...values)
    expect(loudest / 32_768, name).toBeLessThan(0.9)
    expect(Math.max(...values.slice(0, 10)), name).toBeLessThan(loudest / 50)
    expect(Math.max(...values.slice(-400)), name).toBeLessThan(loudest / 50)
  }
})

it('has sounds that are equally loud', () => {
  const all = FILES.map((name) => loudness(join(FOLDER, name)))
  expect(Math.max(...all) - Math.min(...all)).toBeLessThan(1.5)
})

it.runIf(existsSync(USUAL))('is about as loud as the usual notification of Windows', () => {
  const usual = loudness(USUAL)
  for (const name of FILES) {
    const own = loudness(join(FOLDER, name)) + QUIETER
    // An ear hardly notices less than 3, and 10 sound twice as loud.
    expect(Math.abs(own - usual), `${name}: ${own}, and Windows: ${usual}`).toBeLessThan(6)
  }
})
