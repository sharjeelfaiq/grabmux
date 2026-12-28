import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { SOUND_FILES } from '../../../../shared/src/facts/app/sounds'

/** What Windows plays with a notification unless the user chose something else. */
const USUAL = join(process.env['SystemRoot'] ?? '', 'Media', 'Windows Notify System Generic.wav')

/** The loudest 0.4 seconds in decibels, which is how long an ear needs to judge a sound. */
function loudness(path: string): number {
  const file = readFileSync(path)
  const format = file.indexOf('fmt ') + 8
  const channels = file.readUInt16LE(format + 2)
  const rate = file.readUInt32LE(format + 4)
  expect(file.readUInt16LE(format + 14)).toBe(16)
  const start = file.indexOf('data') + 8
  const values = Array.from({ length: Math.floor((file.length - start) / 2) }, (_, i) =>
    file.readInt16LE(start + i * 2),
  )
  const length = Math.round(rate * 0.4) * channels
  const step = Math.round(rate / 20) * channels
  const powers: number[] = []
  for (let from = 0; from === 0 || from + length <= values.length; from += step) {
    const part = values.slice(from, from + length)
    powers.push(part.reduce((sum, value) => sum + (value / 32_768) ** 2, 0) / length)
  }
  return 10 * Math.log10(Math.max(...powers))
}

it.runIf(existsSync(USUAL))('is about as loud as the usual notification of Windows', () => {
  const usual = loudness(USUAL)
  for (const file of Object.values(SOUND_FILES)) {
    const own = loudness(join(import.meta.dirname, '../../../../shared/sounds/raw', file))
    // An ear hardly notices less than 3, and 10 sound twice as loud.
    expect(Math.abs(own - usual), `${file}: ${own}, and Windows: ${usual}`).toBeLessThan(6)
  }
})
