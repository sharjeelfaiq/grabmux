import { STORY_NOTICE } from '@shared/ui/story-notice'
import { useVideoStore } from '@shared/ui/video-store'
import { Button } from '../ui/button'
import { Stack } from '../ui/layout'
import { Heading, Text } from '../ui/text'

/** Stands in the place of the video until the user has read it once. */
export function StoryNotice() {
  const openStory = useVideoStore((state) => state.openStory)
  return (
    <Stack>
      <Heading accessibilityLiveRegion="polite">{STORY_NOTICE.title}</Heading>
      <Text tone="muted">{STORY_NOTICE.text}</Text>
      <Text isBold>{STORY_NOTICE.rule}</Text>
      <Button style={{ alignSelf: 'flex-start' }} onPress={() => void openStory()}>
        {STORY_NOTICE.button}
      </Button>
    </Stack>
  )
}
