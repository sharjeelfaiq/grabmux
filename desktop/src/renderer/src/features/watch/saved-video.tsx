import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { watchAddress } from '@shared/facts/watch/watch-address'
import { FAST, useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { cn } from '@/lib/utils'

interface SavedVideoProps {
  one: Watched
  ref?: Ref<HTMLVideoElement> | undefined
  /** The next one is only made ready. */
  isShown: boolean
  /** Something else needs the attention of the user. */
  isHeld: boolean
  onTime: (now: number, all: number) => void
}

/** Plays one saved file. */
export function SavedVideo({ one, ref, isShown, isHeld, onTime }: SavedVideoProps) {
  const video = useRef<HTMLVideoElement>(null)
  useImperativeHandle(ref, () => video.current!, [])
  const fills = useWatchStore((state) => state.fills)
  const { way, goTo, isPaused, isMuted, isFast, speed, after, end, fail } = useWatchStore()
  const plays = isShown && !isPaused && !isHeld
  const rate = isFast ? FAST : speed
  useEffect(() => {
    if (video.current) video.current.playbackRate = rate
  }, [rate])
  useEffect(() => {
    // A video that is not loaded yet begins there.
    if (isShown && goTo && video.current) video.current.currentTime = goTo.seconds
  }, [isShown, goTo])
  useEffect(() => {
    const player = video.current
    if (!player) return
    // A video that cannot be played says so with an event of its own.
    if (plays) void player.play().catch(() => undefined)
    else player.pause()
  }, [plays])
  useEffect(() => {
    const player = video.current
    if (!isShown || !player) return
    const tell = () => onTime(player.currentTime, player.duration || 0)
    // Without a picture, this PC can play only the sound of the file.
    const isSoundOnly = player.readyState > 0 && player.videoWidth === 0
    if (player.error || isSoundOnly) void fail()
    else tell()
    // The functions are new each time, and only the change to being shown counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShown])
  return (
    <video
      ref={video}
      data-way={isShown ? way : undefined}
      data-shown={isShown || undefined}
      src={watchAddress(one.item.id, one.index)}
      preload="auto"
      muted={isMuted || !isShown}
      loop={after === 'repeat'}
      aria-label={isShown ? one.title : undefined}
      aria-hidden={!isShown}
      onLoadedMetadata={({ currentTarget }) => {
        currentTarget.playbackRate = rate
        if (!isShown) return
        if (currentTarget.videoWidth === 0) void fail()
        else onTime(currentTarget.currentTime, currentTarget.duration)
      }}
      onTimeUpdate={({ currentTarget }) =>
        isShown && onTime(currentTarget.currentTime, currentTarget.duration)
      }
      onEnded={end}
      onError={() => isShown && void fail()}
      className={cn(
        'absolute inset-0 size-full',
        fills ? 'object-cover' : 'object-contain',
        isShown ? 'watched' : 'invisible',
      )}
    />
  )
}
