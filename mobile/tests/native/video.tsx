import { EventEmitter } from 'node:events'
import type { VideoPlayerEvents } from 'expo-video'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

// The player of the phone, which has no picture here. A test says what a file has and what happens.

interface FakeTrack {
  isSupported: boolean
  size: { width: number; height: number }
}
const UPRIGHT: FakeTrack = { isSupported: true, size: { width: 1080, height: 1920 } }

export class FakePlayer {
  loop = false
  muted = false
  playbackRate = 1
  currentTime = 0
  duration = 0
  playing = false
  status = 'loading'
  timeUpdateEventInterval = 0
  bufferOptions = {}
  seekTolerance = {}
  scrubbingModeOptions = {}
  private readonly events = new EventEmitter()
  constructor(readonly source: string) {}

  play = () => this.turn(true)
  pause = () => this.turn(false)
  seekBy = (seconds: number) => void (this.currentTime += seconds)
  addListener = (name: string, listener: () => void) => {
    this.events.on(name, listener)
    return { remove: () => this.events.off(name, listener) }
  }
  send<K extends keyof VideoPlayerEvents>(name: K, event: object = {}) {
    this.events.emit(name, event)
  }
  load(track = UPRIGHT, duration = 60) {
    this.status = 'readyToPlay'
    this.duration = duration
    this.send('sourceLoad', { duration, availableVideoTracks: [track] })
  }
  /** Also what Android does by itself, for example for a call. */
  turn(isPlaying: boolean) {
    if (this.playing === isPlaying) return
    this.playing = isPlaying
    this.send('playingChange', { isPlaying })
  }
}

/** Those that are on the screen or made ready now. */
export const players: FakePlayer[] = []

export function useVideoPlayer(source: string, prepare: (player: FakePlayer) => void): FakePlayer {
  const [player] = useState(() => {
    const made = new FakePlayer(source)
    prepare(made)
    return made
  })
  useEffect(() => {
    players.push(player)
    return () => void players.splice(players.indexOf(player), 1)
  }, [player])
  return player
}

interface FakeView {
  contentFit: string
  onFirstFrameRender?: () => void
}
export const VideoView = ({ contentFit, ...others }: FakeView) => (
  <View testID={`picture-${contentFit}`} {...others} />
)
