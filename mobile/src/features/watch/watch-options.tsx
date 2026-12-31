import { useHistoryStore } from '@shared/ui/saved/history-store'
import { LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { isStatus } from '@shared/facts/statuses/status'
import {
  SIZES,
  SUBTITLE_SIZE,
  SUBTITLES,
  useSubtitleChoices,
} from '@shared/ui/watch/subtitle-store'
import { AFTER, type After } from '@shared/ui/watch/watch-order'
import { isFromHistory, SPEEDS, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { FILL_SCREEN, TOUCHES } from '@shared/ui/watch/watch-ways'
import type { VideoPlayer } from 'expo-video'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useFills, useShownSize } from './fills'
import { useFavouriteEntry } from './taps'
import { WaysList } from './ways-list'
import { Named, Stack } from '../../ui/layout'
import { MenuButton, MenuGroup } from '../../ui/above/more-menu'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { RowBox, Rows } from '../../ui/rows/group'
import { Switch } from '../../ui/switch'
import { Text } from '../../ui/text'
import { Connected } from '../../ui/connected'

/** Everything that is seldom needed while watching. Holding the middle of the picture opens it too. */
export function WatchOptions({ now, player }: { now: Shown; player: VideoPlayer | null }) {
  const { speed, after, change, openElsewhere } = useWatchStore()
  const askToDelete = useHistoryStore((state) => state.askToDelete)
  const listen = useListenStore((state) => state.open)
  const isVideo = now.kind === 'video'
  const subtitles = useSubtitleChoices()
  const saved = isFromHistory(now) ? now : null
  const favourite = useFavouriteEntry(now)
  const close = () => change({ areOptionsOpen: false })
  const goAfter = (after: After) => {
    const { at } = useWatchStore.getState()
    const seconds = player?.currentTime ?? 0
    change({ after })
    // Among the others in their new order, the page may have to load this video again.
    if (useWatchStore.getState().at !== at) change({ goTo: { seconds } })
  }
  const entry = (name: string, run: () => void, isDeleting = false) => (
    <MenuButton
      isDeleting={isDeleting}
      onPress={() => {
        close()
        run()
      }}
    >
      {name}
    </MenuButton>
  )
  return (
    <Sheet label="Options" onClose={close}>
      <SheetTitle title="Options" onClose={close} />
      {isVideo && (
        <Stack>
          <Named isRead name="Speed">
            <Connected
              label="Speed"
              choices={SPEEDS}
              chosen={speed}
              onChange={(speed) => change({ speed })}
            />
          </Named>
          <Named isRead name="After the video">
            <Connected label="After the video" choices={AFTER} chosen={after} onChange={goAfter} />
          </Named>
          {subtitles && (
            <>
              <Named isRead name={SUBTITLES}>
                <Connected
                  label={SUBTITLES}
                  choices={subtitles.choices}
                  chosen={subtitles.shown}
                  onChange={subtitles.choose}
                />
              </Named>
              <Named isRead name={SUBTITLE_SIZE}>
                <Connected
                  label={SUBTITLE_SIZE}
                  choices={SIZES}
                  chosen={subtitles.size}
                  onChange={subtitles.setSize}
                />
              </Named>
            </>
          )}
          <Fill />
        </Stack>
      )}
      <Stack gap={8}>
        <MenuGroup name="Open and share">
          {isVideo && favourite && entry(favourite.name, favourite.turn)}
          {isVideo &&
            entry('Only the video', () =>
              change({
                isBare: true,
                note: 'Hold the middle of the picture to bring the buttons back.',
              }),
            )}
          {saved &&
            isVideo &&
            entry(LISTEN_ONLY, () => listen(saved.item, player?.currentTime ?? 0, saved.index))}
          {saved && entry('Open in another app', () => void openElsewhere('open'))}
          {saved &&
            isVideo &&
            !isStatus(saved.item.videoId) &&
            entry(READ_TEXT, () => showTextOf(saved.item))}
        </MenuGroup>
        {isVideo && <Ways />}
        <MenuGroup name="Delete">
          {saved && entry('Delete file', () => askToDelete([saved.item]), true)}
        </MenuGroup>
      </Stack>
    </Sheet>
  )
}

/** What two fingers do on the picture. */
function Fill() {
  const isOn = useFills(
    useShownSize((state) => state.size),
    useWindowDimensions(),
  )
  const change = useWatchStore((state) => state.change)
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        minHeight: 56,
      }}
    >
      <Text isBold style={{ flex: 1 }}>
        {FILL_SCREEN}
      </Text>
      <Switch label={FILL_SCREEN} isOn={isOn} onChange={(fills) => change({ fills })} />
    </View>
  )
}

/** The touches that no button shows. */
function Ways() {
  const [isOpen, setIsOpen] = useState(false)
  const { name } = TOUCHES
  const change = useWatchStore((state) => state.change)
  return (
    <Rows>
      <MenuButton
        accessibilityState={{ expanded: isOpen }}
        onPress={() => {
          setIsOpen(!isOpen)
          change({ hasSeenWays: true })
        }}
      >
        {name}
      </MenuButton>
      {isOpen && (
        <RowBox>
          <WaysList />
        </RowBox>
      )}
    </Rows>
  )
}
