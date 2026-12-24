import { countVideos } from '@shared/count-videos'
import { qualityName, withContainer } from '@shared/quality'
import { useAppStore } from '@shared/ui/app-store'
import { useQueueStore } from '@shared/ui/queue-store'
import type { SeveralLinks as Links } from '@shared/video-link'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Card, Lines, Stack } from '../ui/layout'
import { Alert, Text } from '../ui/text'

/** What was found in a pasted list, before anything is added to the queue. */
export function SeveralLinks({ found: { links, refused, leftOut } }: { found: Links }) {
  const settings = useAppStore((state) => state.settings)
  return (
    <Stack gap={20}>
      {links.length > 0 ? (
        <Stack gap={8}>
          <Text isBold size="large" accessibilityRole="header">
            {countVideos(links.length)} for the queue
          </Text>
          {settings && (
            <Text>
              Saved with your defaults from Settings:{' '}
              {qualityName(withContainer(settings.defaultQuality, settings.defaultContainer))}. Each
              title appears when it is the video's turn.
            </Text>
          )}
          <Card>
            <Lines>
              {links.map((link) => (
                <Text key={link} style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
                  {link}
                </Text>
              ))}
            </Lines>
          </Card>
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
          <Card>
            <Lines>
              {refused.map(({ text, message }, index) => (
                <View key={index} style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
                  <Text numberOfLines={1}>{text}</Text>
                  <Text tone="error">{message}</Text>
                </View>
              ))}
            </Lines>
          </Card>
        </Stack>
      )}
    </Stack>
  )
}

export function AddLinksButton({ links }: { links: string[] }) {
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button variant="default" style={{ flexGrow: 1 }} onPress={() => void addLinks(links)}>
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
