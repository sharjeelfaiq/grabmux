import { STORY_NOTICE } from '@shared/ui/story-notice'
import { useVideoStore } from '@shared/ui/video-store'
import { Button } from '@/components/ui/button'

/** Stands in the place of the video until the user has read it once. */
export function StoryNotice() {
  const openStory = useVideoStore((state) => state.openStory)
  const { text, rule, button } = STORY_NOTICE
  return (
    <>
      <p className="text-muted-foreground">{text}</p>
      <p className="font-semibold">{rule}</p>
      <Button className="self-start" onClick={() => void openStory()}>
        {button}
      </Button>
    </>
  )
}
