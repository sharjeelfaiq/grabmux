import { useEffect, useState, type ReactNode } from 'react'
import { showPicture } from '@shared/ui/picture'
import { largePicture } from '@shared/ui/video-facts'
import { cn } from '@/lib/utils'

/** What YouTube sends in place of a picture that it does not have is this wide. */
const NONE_WIDTH = 120

/** The large picture of a video, or the small one where there is no other. Null while neither is known. */
export function useLargePicture(videoId: string, small: string | null | undefined) {
  const [broken, setBroken] = useState<string[]>([])
  const url = [largePicture(videoId), small].find((one) => one && !broken.includes(one)) ?? null
  return { url, skip: () => url && setBroken((before) => [...before, url]) }
}

type LargePicture = ReturnType<typeof useLargePicture>

/** A picture in its frame. A high one is not cut off. */
export function LargeImage({ picture, className }: { picture: LargePicture; className?: string }) {
  const { url, skip } = picture
  const [isHigh, setIsHigh] = useState(false)
  if (!url) return null
  return (
    <img
      src={url}
      alt=""
      referrerPolicy="no-referrer"
      onError={skip}
      onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
        if (naturalWidth <= NONE_WIDTH && url.startsWith('https:')) skip()
        setIsHigh(naturalHeight > naturalWidth)
      }}
      className={cn(
        'absolute inset-0 size-full',
        isHigh ? 'object-contain' : 'object-cover',
        className,
      )}
    />
  )
}

interface FrameProps {
  hasPicture: boolean
  className?: string
  children: ReactNode
}

export function Frame({ hasPicture, className, children }: FrameProps) {
  return (
    <div
      className={cn(
        'relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-muted text-[13px] text-muted-foreground',
        className,
      )}
    >
      {!hasPicture && 'No picture'}
      {children}
    </div>
  )
}

/** Words on a picture. */
export function Tag({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'absolute rounded-sm bg-tag px-1.75 text-[13px] leading-6 font-semibold text-tag-foreground tabular-nums',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** The small picture that Grabmux keeps on this PC for a video in one of its lists. */
export function useSavedPicture(videoId: string | null): string | null {
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => showPicture(videoId, setAddress), [videoId])
  return address
}

interface SavedPictureProps {
  videoId: string
  className?: string
  imageClassName?: string
  children?: ReactNode
}

export function SavedPicture({ videoId, className, imageClassName, children }: SavedPictureProps) {
  const address = useSavedPicture(videoId)
  return (
    <Frame hasPicture={address !== null} className={className}>
      {address && (
        <img
          src={address}
          alt=""
          className={cn('absolute inset-0 size-full object-cover', imageClassName)}
        />
      )}
      {children}
    </Frame>
  )
}
