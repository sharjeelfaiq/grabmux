import { countVideos } from '@shared/count-videos'
import { qualityName, withContainer } from '@shared/quality'
import { useAppStore } from '@shared/ui/app-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useLinksToAdd } from '@shared/ui/saved-before'
import type { SeveralLinks as Links } from '@shared/video-link'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { Lines, Stack } from '../ui/layout'
import { Alert, Text } from '../ui/text'

/** What was found in a pasted list, before anything is added to the queue. */
export function SeveralLinks({ found: { links, refused, leftOut } }: { found: Links }) {
  const { text, isLeftOut, leaveOut } = useLinksToAdd(links)
  return (
    <Stack gap={20}>
      {links.length > 0 ? (
        <Stack gap={8}>
          <Text isBold size="large" accessibilityRole="header">
            {countVideos(links.length)} for the queue
          </Text>
          <UsualQuality note="Each title appears when it is the video's turn." />
          <Lines>
            {links.map((link) => (
              <Text key={link} style={{ paddingVertical: 8 }}>
                {link}
              </Text>
            ))}
          </Lines>
          {text && (
            <Choice isMany isChosen={isLeftOut} onChoose={() => leaveOut(!isLeftOut)}>
              <Text style={{ flex: 1 }}>{text}</Text>
            </Choice>
          )}
          {leftOut > 0 && (
            <Alert>
              Only the first {links.length} can be added together. Paste the other {leftOut} after
              that.
            </Alert>
          )}
        </Stack>
      ) : (
        <Text isBold size="large" accessibilityRole="header">
          None of these links can be used
        </Text>
      )}
      {refused.length > 0 && (
        <Stack gap={8}>
          {links.length > 0 && <Text isBold>Left out</Text>}
          <Lines>
            {refused.map(({ text, message }, index) => (
              <View key={index} style={{ paddingVertical: 8 }}>
                <Text numberOfLines={1}>{text}</Text>
                <Text tone="error">{message}</Text>
              </View>
            ))}
          </Lines>
        </Stack>
      )}
    </Stack>
  )
}

/** How videos are saved that go to the queue without being read first. */
export function UsualQuality({ note }: { note?: string }) {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  const { defaultQuality, defaultContainer } = settings
  return (
    <Text>
      Saved with your defaults from Settings:{' '}
      {qualityName(withContainer(defaultQuality, defaultContainer))}. {note}
    </Text>
  )
}

export function AddLinksButton({ links: found }: { links: string[] }) {
  const { links } = useLinksToAdd(found)
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button variant="default" disabled={links.length === 0} onPress={() => void addLinks(links)}>
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
