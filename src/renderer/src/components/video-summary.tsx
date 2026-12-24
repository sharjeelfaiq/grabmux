import { useState } from 'react'
import type { Video } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { cn } from '@/lib/utils'

interface VideoSummaryProps {
  video: Video
  /** Leaves room for the choices below it. */
  isSmall?: boolean
}

export function VideoSummary({ video, isSmall }: VideoSummaryProps) {
  return (
    <section
      aria-label="Video"
      className={cn(
        'grid grid-cols-[144px_minmax(0,1fr)] gap-4',
        !isSmall && 'md:grid-cols-[240px_minmax(0,1fr)] md:gap-6',
      )}
    >
      <Thumbnail key={video.thumbnailUrl} url={video.thumbnailUrl} />
      <div className="space-y-1 break-words">
        <h2
          className={cn(
            'line-clamp-3 text-base leading-snug font-semibold md:text-[19px]',
            isSmall && 'line-clamp-2',
          )}
        >
          {video.title}
        </h2>
        {video.channel && <p className="text-muted-foreground">{video.channel}</p>}
        {video.durationSeconds !== null && (
          <p className="text-muted-foreground">
            <span className="sr-only">Length: </span>
            {formatDuration(video.durationSeconds)}
          </p>
        )}
      </div>
    </section>
  )
}

function Thumbnail({ url }: { url: string | null }) {
  const [isBroken, setIsBroken] = useState(false)
  return (
    <div className="grid aspect-video place-items-center self-start overflow-hidden border border-border bg-muted text-[13px] text-muted-foreground">
      {url && !isBroken ? (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-contain"
          onError={() => setIsBroken(true)}
        />
      ) : (
        'No picture'
      )}
    </div>
  )
}
