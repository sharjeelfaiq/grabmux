import { watchAddress } from '@shared/facts/watch/watch-address'
import { loadPicture } from '@shared/ui/common/picture'
import {
  hearNews,
  hearProblem,
  STEP_SECONDS,
  useListenStore,
  type SoundOutput,
} from '@shared/ui/listen/listen-store'
import { useWatchStore, type Watched } from '@shared/ui/watch/watch-store'

const MINUTE_MS = 60_000

/** Plays saved files without a picture, also while the window is hidden. */
export function createSoundOutput(): SoundOutput {
  const player = new Audio()
  let files: Watched[] = []
  let at = 0
  let speed = 1
  let stopsAtEnd = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const tell = (isAsleep = false) => {
    const now = files[at]
    if (!now) return
    const all = Number.isFinite(player.duration) ? player.duration : 0
    const isPaused = player.paused || player.ended
    hearNews({ key: now.key, seconds: player.currentTime, all, isPaused, isAsleep })
    navigator.mediaSession.playbackState = isPaused ? 'paused' : 'playing'
    if (all > 0) {
      const position = Math.min(player.currentTime, all)
      navigator.mediaSession.setPositionState({ duration: all, position, playbackRate: speed })
    }
  }
  const play = () => void player.play().catch(() => undefined)
  /** Loads another one, and leaves it to the caller whether it plays. */
  const load = (next: number, seconds: number) => {
    at = next
    const now = files[at]!
    player.src = watchAddress(now.item.id, now.index)
    player.currentTime = seconds
    player.playbackRate = speed
    void describe(now)
  }
  const show = (next: number) => {
    if (!files[next]) return
    load(next, 0)
    play()
  }
  const describe = async (now: Watched) => {
    const picture = await loadPicture(now.item.videoId)
    if (files[at] !== now) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: now.title,
      artwork: picture ? [{ src: picture }] : [],
    })
  }

  player.addEventListener('timeupdate', () => tell())
  player.addEventListener('durationchange', () => tell())
  player.addEventListener('play', () => tell())
  player.addEventListener('pause', () => tell())
  // A new source sets it back.
  player.addEventListener('loadedmetadata', () => void (player.playbackRate = speed))
  player.addEventListener('error', () => {
    const now = files[at]
    if (now) void hearProblem(now.key)
  })
  player.addEventListener('ended', () => {
    const hasNext = at < files.length - 1
    if (hasNext && !stopsAtEnd) return show(at + 1)
    tell(stopsAtEnd)
    stopsAtEnd = false
  })
  watchHeadphones(() => player.pause())

  const output: SoundOutput = {
    open: (list, first, seconds) => {
      files = list
      load(first, seconds)
      play()
    },
    arrange: (list, now) => {
      files = list
      at = now
    },
    show,
    play: () => {
      // It stopped at the end for the night, so the next one is wanted now.
      if (player.ended && at < files.length - 1) show(at + 1)
      else play()
    },
    pause: () => player.pause(),
    seek: (seconds) => void (player.currentTime = seconds),
    setSpeed: (wanted) => {
      speed = wanted
      player.playbackRate = wanted
    },
    setSleep: (sleep) => {
      clearTimeout(timer)
      stopsAtEnd = sleep === 'end'
      if (typeof sleep !== 'number') return
      timer = setTimeout(() => {
        player.pause()
        tell(true)
      }, sleep * MINUTE_MS)
    },
    close: () => {
      clearTimeout(timer)
      stopsAtEnd = false
      files = []
      player.pause()
      // Lets go of the file, so that Windows can delete or move it.
      player.removeAttribute('src')
      player.load()
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
    },
  }
  takeKeys(output)
  return output
}

/** The media keys, those of a headset, and the panel that Windows shows beside the volume. */
function takeKeys({ play, pause }: SoundOutput): void {
  const { step, seek, close } = useListenStore.getState()
  /** A video that is being watched comes first. */
  const watched = () => {
    const watching = useWatchStore.getState()
    return watching.list && watching
  }
  const goBy = (by: number) => {
    const { show, at } = watched() ?? useListenStore.getState()
    show(at + by)
  }
  const turn = (isPaused: boolean, run: () => void) => () => {
    const watching = watched()
    if (watching) watching.change({ isPaused })
    else run()
  }
  const keys = navigator.mediaSession
  keys.setActionHandler('play', turn(false, play))
  keys.setActionHandler('pause', turn(true, pause))
  keys.setActionHandler('stop', close)
  keys.setActionHandler('previoustrack', () => goBy(-1))
  keys.setActionHandler('nexttrack', () => goBy(1))
  keys.setActionHandler('seekbackward', () => step(-STEP_SECONDS))
  keys.setActionHandler('seekforward', () => step(STEP_SECONDS))
  keys.setActionHandler('seekto', ({ seekTime }) => seekTime !== undefined && seek(seekTime))
}

/**
 * Windows goes on with the loudspeaker when headphones are pulled out. It says only that something has
 * changed, so the one that was used is looked for.
 */
function watchHeadphones(pause: () => void): void {
  const used = async () => {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const outputs = devices.filter(({ kind }) => kind === 'audiooutput')
    const chosen = outputs.find(({ deviceId }) => deviceId === 'default')?.groupId
    // The entry "default" stands for one of the others.
    const real = outputs.filter(({ deviceId }) => !['default', 'communications'].includes(deviceId))
    return { chosen, there: new Set(real.map(({ groupId }) => groupId)) }
  }
  let before: string | undefined
  void used().then(({ chosen }) => void (before = chosen))
  navigator.mediaDevices.addEventListener('devicechange', () => {
    void used().then(({ chosen, there }) => {
      if (before !== undefined && !there.has(before)) pause()
      before = chosen
    })
  })
}
