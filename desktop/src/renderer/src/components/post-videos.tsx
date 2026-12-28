import type { Post } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { useVideoStore } from '@shared/ui/video/video-store'
import { SoftPicture } from '@/components/soft-picture'
import { Tick } from '@/components/ui/tick'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const { parts, choosePart } = useVideoStore()
  return (
    <ul
      aria-label={
        post.videos.some(({ isPhoto }) => isPhoto) ? 'Videos and photos' : 'Videos in this post'
      }
      className="max-h-[38vh] shrink-0 divide-y divide-border overflow-auto border-y border-border"
    >
      {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
        <li key={id}>
          <label className="flex cursor-pointer items-center gap-3 py-2.5">
            <Tick checked={parts.includes(id)} onChange={(isWanted) => choosePart(id, isWanted)} />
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
          </label>
        </li>
      ))}
    </ul>
  )
}
