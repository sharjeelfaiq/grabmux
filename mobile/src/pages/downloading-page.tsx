import type { QueueState } from '@shared/api'
import { useIsQuiet } from '@shared/ui/home'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import { LastDownload, useHasLast } from '../features/downloads/last-download'
import { NextList, QueueNotices } from '../features/queue/next-list'
import { DownloadingNow } from '../features/downloads/now'
import { OtherLists } from '../features/lists/other-lists'
import { paste } from '../features/app/place-store'
import { Button } from '../ui/button'
import { Notice, Stack } from '../ui/layout'
import { OwnWidth, useRoom, useWindowShape } from '../ui/room'
import { Text } from '../ui/text'
import { PartPage } from './part-page'
import { useScrollPlace } from './scroll-place'
import { TITLE } from './title-way'

/** How far down the user was before they opened another part. */
const downloadingPlace = { y: 0 }
/** With the edges of the page. */
const COLUMN = 720

/** What is being saved, what waits, and what became of the last one. In a wide window, what waits is at the right. */
export function DownloadingPage({ queue }: { queue: QueueState | null }) {
  const isQuiet = useIsQuiet()
  const scroll = useScrollPlace(downloadingPlace)
  const isRunning = useRunningNow() !== null
  const hasLast = useHasLast()
  const shape = useWindowShape()
  const hasTwo = shape.hasTwo && (isRunning || hasLast)
  const { width } = useRoom()
  // A phone on its side has the picture beside the words, which need the whole width.
  const most = shape.isLow ? width : COLUMN
  const column = hasTwo ? width / 2 : Math.min(width, most)
  const keepTop = useSamePlace(hasTwo, (by) =>
    scroll.ref.current?.scrollTo({ y: Math.max(downloadingPlace.y + by, 0), animated: false }),
  )
  return (
    <PartPage name="downloading" title="Downloading" scroll={scroll} place={downloadingPlace}>
      <OwnWidth value={column}>
        <View
          testID="columns"
          style={
            hasTwo
              ? { flexDirection: 'row', alignItems: 'flex-start' }
              : { width: '100%', maxWidth: most, alignSelf: 'center', gap: 24 }
          }
        >
          {(isRunning || hasLast) && (
            <Column name="now" isHalf={hasTwo}>
              <DownloadingNow />
              {hasLast && (
                <View style={{ paddingHorizontal: 20 }}>
                  <LastDownload />
                </View>
              )}
            </Column>
          )}
          <Column name="what waits" isHalf={hasTwo} onTop={keepTop}>
            <Stack gap={24} style={{ paddingHorizontal: 20 }}>
              {queue && <QueueNotices queue={queue} />}
              {queue && <NextList queue={queue} />}
              {isQuiet && (
                <Notice action={<Button onPress={() => void paste()}>Paste a link</Button>}>
                  <Text>What is being saved, and what waits, will be here.</Text>
                </Notice>
              )}
              <OtherLists />
            </Stack>
          </Column>
        </View>
      </OwnWidth>
    </PartPage>
  )
}

interface ColumnProps {
  name: string
  isHalf: boolean
  onTop?: (top: number) => void
  children: ReactNode
}
const Column = ({ name, isHalf, onTop, children }: ColumnProps) => (
  <View
    testID={name}
    onLayout={({ nativeEvent }) => onTop?.(nativeEvent.layout.y)}
    style={{ gap: 24, ...(isHalf && { flex: 1 }) }}
  >
    {children}
  </View>
)

/** Somebody who is down among the waiting videos stays there when these go beside the others, or below them. */
function useSamePlace(hasTwo: boolean, scrollBy: (by: number) => void) {
  const top = useRef(0)
  const isTurned = useRef(false)
  const before = useRef(hasTwo)
  useLayoutEffect(() => {
    if (before.current !== hasTwo) isTurned.current = true
    before.current = hasTwo
  }, [hasTwo])
  return (now: number) => {
    const by = now - top.current
    top.current = now
    if (!isTurned.current) return
    isTurned.current = false
    if (downloadingPlace.y > (by < 0 ? -by : TITLE)) scrollBy(by)
  }
}
