import { useEffect, useState, type ReactNode } from 'react'
import { showPicture } from '@shared/ui/common/picture'
import { largePicture } from '@shared/ui/common/picture'
import { cn } from '@/lib/utils'
import { SoftPicture } from './soft-picture'

/** What YouTube sends in place of a picture that it does not have is this wide. */
const NONE_WIDTH = 120

/** The large picture of a video, or the small one where there is no other. Null while neither is known. */
export function useLargePicture(videoId: string | null, small: string | null | undefined) {
  const [broken, setBroken] = useState<string[]>([])
  const url =
    [videoId && largePicture(videoId), small].find((one) => one && !broken.includes(one)) ?? null
  return { url, skip: () => url && setBroken((before) => [...before, url]) }
}

type LargePicture = ReturnType<typeof useLargePicture>

/** A picture in its frame. A high one is not cut off. */
export function LargeImage({ picture, className }: { picture: LargePicture; className?: string }) {
  const { url, skip } = picture
  const [isHigh, setIsHigh] = useState(false)
  if (!url) return null
  return (
    <SoftPicture
      src={url}
      referrerPolicy="no-referrer"
      onError={skip}
      onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
        if (naturalWidth <= NONE_WIDTH && url.startsWith('https:')) skip()
        setIsHigh(naturalHeight > naturalWidth)
      }}
      className={cn('absolute inset-0', isHigh ? 'object-contain' : 'object-cover', className)}
    />
  )
}

interface FrameProps {
  hasPicture: boolean
  /** The number of the saved video, whose picture can grow into it. */
  saved?: number | undefined
  /** For a picture that goes on to the next place with its video. */
  travels?: { videoId: string; kind: string } | undefined
  className?: string
  children: ReactNode
}

export function Frame({ hasPicture, saved, travels, className, children }: FrameProps) {
  return (
    <div
      data-saved={saved}
      data-travels={travels?.videoId}
      data-stop={travels?.kind}
      className={cn(
        'relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-muted text-xs text-muted-foreground',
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
        'absolute rounded-sm bg-tag px-1.75 text-xs leading-6 font-semibold text-tag-foreground tabular-nums',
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
  saved?: number
  /** It stands in the queue, and goes on from there. */
  isRow?: boolean
  className?: string
  imageClassName?: string
  children?: ReactNode
}

export function SavedPicture(props: SavedPictureProps) {
  const { videoId, saved, isRow, className, imageClassName, children } = props
  const address = useSavedPicture(videoId)
  return (
    <Frame
      hasPicture={address !== null}
      saved={saved}
      travels={isRow ? { videoId, kind: 'row' } : undefined}
      className={className}
    >
      {address && (
        <SoftPicture
          src={address}
          className={cn('absolute inset-0 object-cover', imageClassName)}
        />
      )}
      {children}
    </Frame>
  )
}
