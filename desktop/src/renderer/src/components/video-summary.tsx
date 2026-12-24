import { useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { cn } from '@/lib/utils'

const LAYOUTS = {
  /** Leaves room for the choices below it. */
  small:
    'grid grid-cols-[112px_minmax(0,1fr)] items-center gap-3 md:grid-cols-[200px_minmax(0,1fr)] md:gap-5',
  medium:
    'grid grid-cols-[144px_minmax(0,1fr)] items-center gap-4 md:grid-cols-[280px_minmax(0,1fr)] md:gap-6',
  /** The picture above the text. It shrinks in a low window, so the buttons stay in view. */
  large: 'space-y-4 [&>:first-child]:w-[min(100%,clamp(200px,180vh-690px,600px))]',
}

interface VideoSummaryProps {
  video: Video
  size: keyof typeof LAYOUTS
  /** Shown after the length. */
  extra?: string
  /** One more line. */
  children?: ReactNode
}

export function VideoSummary({ video, size, extra, children }: VideoSummaryProps) {
  const { title, channel, durationSeconds, thumbnailUrl } = video
  const facts = [channel, durationSeconds !== null && formatDuration(durationSeconds), extra]
  return (
    <section aria-label="Video" className={LAYOUTS[size]}>
      <Thumbnail key={thumbnailUrl} url={thumbnailUrl} />
      <div className="min-w-0 space-y-1 break-words">
        <h2
          className={cn(
            'text-base leading-snug font-semibold md:text-[19px]',
            size === 'small' ? 'line-clamp-2' : 'line-clamp-3',
          )}
        >
          {title}
        </h2>
        <p className="text-muted-foreground">{facts.filter(Boolean).join(', ')}</p>
        {children}
      </div>
    </section>
  )
}

function Thumbnail({ url }: { url: string | null }) {
  const [isBroken, setIsBroken] = useState(false)
  return (
    <div className="grid aspect-video place-items-center overflow-hidden rounded-md border border-border bg-muted text-[13px] text-muted-foreground">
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
