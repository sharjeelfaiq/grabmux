import type { Post } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { useVideoStore } from '@shared/ui/video/video-store'
import { BLOCK } from '@/ui/rows/block'
import { VideoParts } from '@/ui/rows/video-parts'
import { TickRow } from '@/ui/choice'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const { parts, choosePart } = useVideoStore()
  return (
    <ul
      aria-label={
        post.videos.some(({ isPhoto }) => isPhoto) ? 'Videos and photos' : 'Videos in this post'
      }
      className={`max-h-[38vh] shrink-0 overflow-y-auto ${BLOCK}`}
    >
      {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
        <li key={id}>
          <TickRow checked={parts.includes(id)} onChange={(isWanted) => choosePart(id, isWanted)}>
            <VideoParts
              picture={thumbnailUrl}
              title={`${index + 1}. ${title}`}
              facts={durationSeconds !== null && formatDuration(durationSeconds)}
            />
          </TickRow>
        </li>
      ))}
    </ul>
  )
}
