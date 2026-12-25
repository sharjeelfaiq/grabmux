import type { Post } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { postTitle } from '@shared/ui/post'
import { useVideoStore } from '@shared/ui/video-store'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const { parts, choosePart } = useVideoStore()
  return (
    <section aria-label="Videos in this post" className="space-y-2">
      <h2 className="text-[19px] font-semibold">{postTitle(post)}</h2>
      <ul className="max-h-80 divide-y divide-border overflow-auto rounded-md border border-border bg-card">
        {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
          <li key={id}>
            <label className="flex items-center gap-3 px-4 py-2">
              <input
                type="checkbox"
                checked={parts.includes(id)}
                onChange={({ target }) => choosePart(id, target.checked)}
                className="size-4.5 shrink-0 accent-mark"
              />
              <span className="grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-sm bg-muted">
                {thumbnailUrl && (
                  <img src={thumbnailUrl} alt="" className="size-full object-contain" />
                )}
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
                {index + 1}. {title}
              </span>
              {durationSeconds !== null && (
                <span className="shrink-0 text-muted-foreground">
                  {formatDuration(durationSeconds)}
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
