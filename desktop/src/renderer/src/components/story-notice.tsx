import { STORY_NOTICE } from '@shared/ui/story-notice'
import { useVideoStore } from '@shared/ui/video-store'
import { Button } from '@/components/ui/button'

/** Stands in the place of the video until the user has read it once. */
export function StoryNotice() {
  const openStory = useVideoStore((state) => state.openStory)
  const { title, text, rule, button } = STORY_NOTICE
  return (
    <section aria-label={title} className="md:pt-8">
      <h2 className="font-display text-[26px] leading-[1.1] font-semibold">{title}</h2>
      <p className="mt-3 text-muted-foreground md:text-[17px]">{text}</p>
      <p className="mt-2 mb-5 font-semibold">{rule}</p>
      <Button onClick={() => void openStory()}>{button}</Button>
    </section>
  )
}
