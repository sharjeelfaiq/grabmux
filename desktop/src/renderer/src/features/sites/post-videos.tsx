import type { Post } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { useVideoStore } from '@shared/ui/video/video-store'
import { SoftPicture } from '@/ui/soft-picture'
import { TickRow } from '@/ui/choice'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const { parts, choosePart } = useVideoStore()
  return (
    <ul
      aria-label={
        post.videos.some(({ isPhoto }) => isPhoto) ? 'Videos and photos' : 'Videos in this post'
      }
      className="-mx-3 max-h-[38vh] shrink-0 space-y-0.5 overflow-auto border-y border-border px-3 py-0.5"
    >
      {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
        <li key={id}>
          <TickRow checked={parts.includes(id)} onChange={(isWanted) => choosePart(id, isWanted)}>
            <span className="grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
              {thumbnailUrl && <SoftPicture src={thumbnailUrl} className="object-contain" />}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 font-semibold wrap-anywhere">
              {index + 1}. {title}
            </span>
            {durationSeconds !== null && (
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {formatDuration(durationSeconds)}
              </span>
            )}
          </TickRow>
        </li>
      ))}
    </ul>
  )
}
