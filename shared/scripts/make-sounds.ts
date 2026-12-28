// Makes the two sounds of Grabmux (GM-276). They are calculated here, so nobody else has rights to them.
// Run it with `npm run sounds` in shared/ after a change, and listen to both.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SOUND_FILES, type Sound } from '../src/facts/app/sounds.ts'

const RATE = 44_100
/** Loud enough beside the usual sounds of Windows and Android, see desktop/tests/unit/app/sounds.test.ts. */
const PEAK = 10 ** (-9 / 20)
/** The end fades to nothing, so that it never clicks. */
const FADE = 0.08

/** One of the waves in a tone: how high above it, how loud, and how many seconds it can be heard. */
type Wave = [height: number, loudness: number, seconds: number]

/** One soft stroke, like a finger on wood or on a small bell. */
interface Stroke {
  /** In seconds. */
  at: number
  hertz: number
  /** How long it takes to reach its loudness. */
  rise: number
  waves: Wave[]
}

const half = (share: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, share)))

function draw(seconds: number, strokes: Stroke[]): number[] {
  const values = Array.from({ length: Math.round(seconds * RATE) }, (_, place) => {
    const now = place / RATE
    const sum = strokes.reduce((sum, { at, hertz, rise, waves }) => {
      const since = now - at
      if (since < 0) return sum
      const tone = waves.map(
        ([height, loudness, lasts]) =>
          loudness *
          Math.exp((-4 * since) / lasts) *
          Math.sin(2 * Math.PI * hertz * height * since),
      )
      return sum + half(since / rise) * tone.reduce((one, other) => one + other)
    }, 0)
    return sum * half((seconds - now) / FADE)
  })
  const loudest = Math.max(...values.map(Math.abs))
  return values.map((value) => Math.round((value / loudest) * PEAK * 32_767))
}

const WOOD: Wave[] = [
  [0.5, 0.3, 0.3],
  [1, 1, 0.34],
  [2, 0.16, 0.16],
]

const DRAWN: Record<Sound, number[]> = {
  // One clear stroke that rings out: it is done.
  saved: draw(0.8, [
    {
      at: 0,
      hertz: 784,
      rise: 0.012,
      waves: [
        [0.5, 0.35, 0.6],
        [1, 1, 0.7],
        [2, 0.28, 0.4],
        [3.01, 0.07, 0.18],
      ],
    },
  ]),
  // Two short and lower ones, like a knock on a door: please come.
  'needs-you': draw(0.7, [
    { at: 0, hertz: 440, rise: 0.018, waves: WOOD },
    { at: 0.2, hertz: 440, rise: 0.018, waves: WOOD },
  ]),
}

/** A WAV file with one channel, which Windows, Chromium and Android play without a further program. */
export function soundFile(sound: Sound): Buffer {
  const values = DRAWN[sound]
  const file = Buffer.alloc(44 + values.length * 2)
  file.write('RIFF', 0)
  file.writeUInt32LE(file.length - 8, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(RATE, 24)
  file.writeUInt32LE(RATE * 2, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(values.length * 2, 40)
  values.forEach((value, place) => file.writeInt16LE(value, 44 + place * 2))
  return file
}

if (import.meta.main) {
  for (const [sound, name] of Object.entries(SOUND_FILES)) {
    writeFileSync(join(import.meta.dirname, '../sounds/raw', name), soundFile(sound as Sound))
  }
}
