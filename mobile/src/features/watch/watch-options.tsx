import { useHistoryStore } from '@shared/ui/saved/history-store'
import { LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { isStatus } from '@shared/facts/statuses/status'
import {
  AFTER,
  isFromHistory,
  SPEEDS,
  useWatchStore,
  type Shown,
} from '@shared/ui/watch/watch-store'
import { TOUCHES } from '@shared/ui/watch/watch-ways'
import type { VideoPlayer } from 'expo-video'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { Text } from '../../ui/text'
import { WordTabs } from '../../ui/word-tabs'

/** Everything that is seldom needed while watching. Holding the middle of the picture opens it too. */
export function WatchOptions({ now, player }: { now: Shown; player: VideoPlayer | null }) {
  const { speed, after, change, openElsewhere } = useWatchStore()
  const askToDelete = useHistoryStore((state) => state.askToDelete)
  const listen = useListenStore((state) => state.open)
  const isVideo = now.kind === 'video'
  const saved = isFromHistory(now) ? now : null
  const close = () => change({ areOptionsOpen: false })
  const entry = (name: string, run: () => void) => (
    <Button
      variant="row"
      onPress={() => {
        close()
        run()
      }}
    >
      {name}
    </Button>
  )
  return (
    <Sheet label="Options" onClose={close}>
      <SheetTitle title="Options" onClose={close} />
      {isVideo && (
        <View style={{ marginHorizontal: -SHEET_PADDING }}>
          <Text size="small" tone="muted" style={{ paddingHorizontal: SHEET_PADDING }}>
            Speed
          </Text>
          <WordTabs
            label="Speed"
            role="radio"
            choices={SPEEDS}
            chosen={speed}
            onChange={(speed) => change({ speed })}
          />
          <Text
            size="small"
            tone="muted"
            style={{ paddingHorizontal: SHEET_PADDING, paddingTop: 8 }}
          >
            After the video
          </Text>
          <WordTabs
            label="After the video"
            role="radio"
            choices={AFTER}
            chosen={after}
            onChange={(after) => change({ after })}
          />
        </View>
      )}
      <View style={{ marginHorizontal: -8 }}>
        {saved &&
          isVideo &&
          entry(LISTEN_ONLY, () => listen(saved.item, player?.currentTime ?? 0, saved.index))}
        {saved &&
          isVideo &&
          !isStatus(saved.item.videoId) &&
          entry(READ_TEXT, () => showTextOf(saved.item))}
        {isVideo &&
          entry('Only the video', () =>
            change({
              isBare: true,
              note: 'Hold the middle of the picture to bring the buttons back.',
            }),
          )}
        {saved && entry('Open in another app', () => void openElsewhere('open'))}
        {saved && entry('Delete file', () => askToDelete(saved.item))}
        {isVideo && <Ways />}
      </View>
    </Sheet>
  )
}

/** The touches that no button shows. */
function Ways() {
  const [isOpen, setIsOpen] = useState(false)
  const { name, ways } = TOUCHES
  return (
    <>
      <Button
        variant="row"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(!isOpen)}
      >
        {name}
      </Button>
      {isOpen && (
        <View accessibilityLabel={name} style={{ gap: 8, paddingHorizontal: 8, paddingBottom: 8 }}>
          {ways.map(({ how, does }) => (
            <View key={how} accessible style={{ flexDirection: 'row', gap: 16 }}>
              <Text size="small" style={{ flex: 1 }}>
                {how}
              </Text>
              <Text size="small" tone="muted" style={{ flex: 1, textAlign: 'right' }}>
                {does}
              </Text>
            </View>
          ))}
        </View>
      )}
    </>
  )
}
