import type { ReactNode } from 'react'
import type { Video } from '@shared/api'
import { listBeside } from '@shared/facts/lists/list-link'
import { formatDuration } from '@shared/common/format-duration'
import { BackToResults, closePanel } from '@/features/video/panel-parts'
import { SavedBefore } from '@/features/saved/saved-before'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { Frame, LargeImage, Tag, useLargePicture } from '@/ui/picture'
import { WaitingLine } from '@/ui/progress'
import { useIsCopiedLink } from '@shared/ui/sites/copied-link'
import { videoFacts } from '@shared/ui/video/video-facts'
import { useVideoStore } from '@shared/ui/video/video-store'
import { Title } from '@/ui/title'

interface HeadProps {
  /** Null while nobody knows which video a link means. */
  videoId: string | null
  thumbnailUrl: string | null
  title: string
  /** In a corner of the picture. */
  tag?: string | null
  isWaiting?: boolean
  /** Below the title. */
  children: ReactNode
}

/** The picture and the title of the panel. They have the same places before the answer and after it. */
function Head({ videoId, thumbnailUrl, title, tag, isWaiting = false, children }: HeadProps) {
  const picture = useLargePicture(videoId, thumbnailUrl)
  return (
    <section
      aria-label={isWaiting ? undefined : 'Video'}
      className="relative flow-root cramped:flex cramped:gap-3 cramped:pr-9"
    >
      {/* From edge to edge, except where a small one stands beside the title. */}
      <div className="shrink-0 not-cramped:-mx-5 not-cramped:-mt-4 not-cramped:mb-3">
        <Frame
          hasPicture={isWaiting || picture.url !== null}
          travels={videoId === null ? undefined : { videoId, kind: 'panel' }}
          className="max-h-[calc(50vh-240px)] w-full rounded-none cramped:max-h-none cramped:w-36 cramped:rounded-md slim:w-28"
        >
          <LargeImage picture={picture} />
          {tag && (
            <Tag className="right-3 bottom-3 cramped:right-1.5 cramped:bottom-1.5">{tag}</Tag>
          )}
          {isWaiting && <WaitingLine className="absolute inset-x-0 bottom-0 rounded-none" />}
        </Frame>
      </div>
      {/* A title has two lines at most, and one that is shorter leaves them free. */}
      <div className="min-h-18.5 min-w-0">
        <Title
          as="h2"
          className="line-clamp-2 text-xl leading-tight font-bold wrap-anywhere"
          title={isWaiting ? undefined : title}
        >
          {title}
        </Title>
        {children}
      </div>
      <IconButton
        name="close"
        label="Close"
        onClick={closePanel}
        className="absolute -top-1 -right-2 not-cramped:bg-tag not-cramped:text-tag-foreground not-cramped:hover:bg-tag/70 cramped:-top-2"
      />
    </section>
  )
}

export function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds, isLive } = video
  const length = durationSeconds === null ? null : formatDuration(durationSeconds)
  return (
    <Head {...{ videoId: id, title, thumbnailUrl }} tag={isLive ? 'Live now' : length}>
      <p className="mt-1 truncate text-sm text-muted-foreground">{videoFacts(video)}</p>
    </Head>
  )
}

interface WaitingHeadProps {
  videoId: string | null
  title: string
  note: string
}

/** What happens now stands where the title will be. */
export const WaitingHead = ({ videoId, title, note }: WaitingHeadProps) => (
  <Head {...{ videoId, title }} thumbnailUrl={null} isWaiting>
    <p role="status" className="mt-1 text-sm text-muted-foreground">
      {note}
    </p>
  </Head>
)

/** What the link already says before the video is read. */
export const KnownBefore = ({ hasFile = true }: { hasFile?: boolean }) => (
  <>
    <BackToResults />
    <PlaylistBeside />
    <CopiedNote />
    {hasFile && <SavedBefore />}
  </>
)

/** The user did not paste this link, so they should know where it is from. */
export function CopiedNote() {
  if (!useIsCopiedLink()) return null
  return (
    <p className="text-sm text-muted-foreground">
      This is the link that you copied. You can switch this off in Settings.
    </p>
  )
}

/** The video was opened inside a playlist. */
function PlaylistBeside() {
  const { link, changeLink } = useVideoStore()
  const list = listBeside(link)
  if (!list) return null
  return (
    <div className="flex items-center justify-between gap-3">
      <p>This video is part of a playlist.</p>
      <Button variant="plain" className="-mr-3" onClick={() => changeLink(list.url, true)}>
        Show the playlist
      </Button>
    </div>
  )
}
