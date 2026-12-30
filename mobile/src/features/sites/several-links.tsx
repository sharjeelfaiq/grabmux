import { countVideos } from '@shared/common/count-videos'
import { findPreset, usualName } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { firstOf, useLinksToAdd } from '@shared/ui/sites/links-to-add'
import type { SeveralLinks as Links } from '@shared/facts/sites/video-link'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Lines, Stack } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { PresetBar } from '../video/preset-bar'

/** What was found in a pasted list or a file, before anything is added to the queue. */
export function SeveralLinks({ found }: { found: Links }) {
  const { links, heading, facts, group, text, isLeftOut, leaveOut, tooMany } = useLinksToAdd(found)
  const choices = useVideoStore()
  const shown = firstOf(links)
  const refused = firstOf(found.refused)
  return (
    <Stack gap={20}>
      {facts && <Status>{facts}</Status>}
      {found.links.length > 0 ? (
        <Stack gap={8}>
          <Text isBold size="large" accessibilityRole="header">
            {heading}
          </Text>
          {links.length > 0 && (
            <>
              <PresetBar choices={choices} isGeneral />
              <UsualQuality
                preset={choices.preset}
                note="Each title appears when it is the video's turn."
              />
              {group && (
                <Text size="small" tone="muted">
                  {group}
                </Text>
              )}
              <Lines>
                {shown.lines.map((link) => (
                  <Text key={link} style={{ paddingVertical: 8 }}>
                    {link}
                  </Text>
                ))}
              </Lines>
              {shown.more && <Text tone="muted">{shown.more}</Text>}
            </>
          )}
          {text && (
            <Choice isMany isChosen={isLeftOut} onChoose={() => leaveOut(!isLeftOut)}>
              <Text style={{ flex: 1 }}>{text}</Text>
            </Choice>
          )}
          {tooMany && <Alert>{tooMany}</Alert>}
        </Stack>
      ) : (
        <Text isBold size="large" accessibilityRole="header">
          None of these links can be used
        </Text>
      )}
      {found.refused.length > 0 && (
        <Stack gap={8}>
          {found.links.length > 0 && <Text isBold>Left out</Text>}
          <Lines>
            {refused.lines.map(({ text, message }, index) => (
              <View key={index} style={{ paddingVertical: 8 }}>
                <Text numberOfLines={2}>{text}</Text>
                <Text tone="error">{message}</Text>
              </View>
            ))}
          </Lines>
          {refused.more && <Text tone="muted">{refused.more}</Text>}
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
  found,
  preset,
}: {
  found: Pick<Links, 'links' | 'file'>
  preset?: string | null
}) {
  const { links } = useLinksToAdd(found)
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button
      variant="default"
      isLarge
      disabled={links.length === 0}
      onPress={() => void addLinks(links, preset, found.file?.name)}
    >
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
