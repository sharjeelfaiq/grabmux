import { EventEmitter } from 'node:events'
import type { SoundNews } from '@shared/ui/listen/listen-store'
import type { SoundFile } from '../../modules/grabmux-engine/listening'

// Listening.kt for tests on this computer. Nothing is heard, and a test says what happens.

const events = new EventEmitter()

interface Change {
  at?: number
  seconds?: number
  isPlaying?: boolean
}

export const player = {
  files: [] as SoundFile[],
  at: 0,
  seconds: 0,
  isPlaying: false,
  speed: 1,
  sleep: null as number | 'end' | null,
  pictures: [] as string[],
  /** What the phone tells, after a change that it may have made itself. */
  tell(change: Change = {}, more: Partial<SoundNews> = {}): void {
    Object.assign(player, change)
    const { key } = player.files[player.at]!
    const { seconds, isPlaying } = player
    events.emit('onSound', {
      key,
      seconds,
      all: 1200,
      isPaused: !isPlaying,
      isAsleep: false,
      ...more,
    })
  },
  send: (event: 'onBroken' | 'onEnd', message: object = {}): boolean => events.emit(event, message),
}

export default {
  addListener(event: string, listener: (message: unknown) => void) {
    events.on(event, listener)
    return { remove: () => events.off(event, listener) }
  },
  open: async (files: SoundFile[], at: number, seconds: number) => {
    player.files = files
    player.tell({ at, seconds, isPlaying: true })
  },
  arrange: async (files: SoundFile[]) => {
    const { key } = player.files[player.at]!
    Object.assign(player, { files, at: files.findIndex((file) => file.key === key) })
  },
  show: async (at: number) => player.tell({ at, seconds: 0, isPlaying: true }),
  play: async () => player.tell({ isPlaying: true }),
  pause: async () => player.tell({ isPlaying: false }),
  seek: async (seconds: number) => player.tell({ seconds }),
  setSpeed: async (speed: number) => void (player.speed = speed),
  setSleep: async (minutes: number | null, atEnd: boolean) =>
    void (player.sleep = atEnd ? 'end' : minutes),
  setPicture: async (key: string) => void player.pictures.push(key),
  close: async () => void Object.assign(player, { files: [], isPlaying: false }),
}
