import type { ReactNode } from 'react'
import { SavedPicture } from '../picture'
import { SoftPicture } from '../soft-picture'
import { Title } from '../title'

/** Where a menu or a line has less room than a list. */
export const SMALL_PICTURE = 'w-16 shrink-0 rounded-sm'

interface VideoPartsProps {
  title: string
  /** One line about it. */
  facts?: ReactNode
  /** What stands below, if there is more to say or to do. */
  children?: ReactNode
  /** Its picture, if Grabmux knows the address. Null while there is none, and undefined for no place at all. */
  picture?: string | null | undefined
  /** Otherwise the video whose picture Grabmux keeps on this PC. */
  videoId?: string
  /** It stands in the queue, and its picture goes on from there. */
  isInQueue?: boolean
  /** Somebody has to start it, so its picture is half as strong. */
  isPale?: boolean
}

/**
 * Picture, title and facts of a video, which are the same in every list. What lies around them says what a press does.
 * A long title is cut after two lines, and pointing at it shows all of it.
 */
export function VideoParts(props: VideoPartsProps) {
  const { title, facts, children, picture, videoId, isInQueue, isPale } = props
  return (
    <>
      {videoId !== undefined ? (
        // A video from a list has its title and its picture only after it was read.
        <SavedPicture
          key={title}
          isRow={isInQueue}
          videoId={videoId}
          className="w-28 shrink-0 rounded-sm"
          imageClassName={isPale ? 'opacity-50' : undefined}
        />
      ) : (
        picture !== undefined && (
          <span className="aspect-video w-28 shrink-0 overflow-hidden rounded-sm bg-muted">
            {/* One that is not wide, like a photo of a post, is not cut off. */}
            {picture && <SoftPicture src={picture} className="object-contain" />}
          </span>
        )
      )}
      <div className="min-w-0 flex-1 text-left text-sm">
        <Title
          title={title}
          className="line-clamp-2 text-base leading-5 font-semibold wrap-anywhere"
        >
          {title}
        </Title>
        {facts && <p className="text-muted-foreground tabular-nums">{facts}</p>}
        {children}
      </div>
    </>
  )
}
