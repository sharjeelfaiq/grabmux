import { countVideos } from '@shared/count-videos'
import { findPreset, usualName } from '@shared/preset'
import { useAppStore } from '@shared/ui/app-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useVideoStore } from '@shared/ui/video-store'
import { useLinksToAdd } from '@shared/ui/saved-before'
import type { SeveralLinks as Links } from '@shared/video-link'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { Lines, Stack } from '../ui/layout'
import { Alert, Text } from '../ui/text'
import { PresetBar } from './preset-bar'

/** What was found in a pasted list, before anything is added to the queue. */
export function SeveralLinks({ found: { links, refused, leftOut } }: { found: Links }) {
  const { text, isLeftOut, leaveOut } = useLinksToAdd(links)
  const choices = useVideoStore()
  return (
    <Stack gap={20}>
      {links.length > 0 ? (
        <Stack gap={8}>
          <Text isBold size="large" accessibilityRole="header">
            {countVideos(links.length)} for the queue
          </Text>
          <PresetBar choices={choices} isGeneral />
          <UsualQuality
            preset={choices.preset}
            note="Each title appears when it is the video's turn."
          />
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
export function UsualQuality({ note, preset }: { note?: string; preset?: string | null }) {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  const chosen = findPreset(settings, preset)
  return (
    <Text>
      {chosen ? 'Saved with this preset: ' : 'Saved with your defaults from Settings: '}
      {usualName(settings, chosen)}. {note}
    </Text>
  )
}

export function AddLinksButton({
  links: found,
  preset,
}: {
  links: string[]
  preset?: string | null
}) {
  const { links } = useLinksToAdd(found)
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button
      variant="default"
      disabled={links.length === 0}
      onPress={() => void addLinks(links, preset)}
    >
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
