import type { QueueState } from '@shared/api'
import { useIsQuiet } from '@shared/ui/home'
import { ScrollView, View } from 'react-native'
import { useBarSpace } from './bottom-bar'
import { LastDownload } from '../features/downloads/last-download'
import { NextList, QueueNotices } from '../features/queue/next-list'
import { DownloadingNow } from '../features/downloads/now'
import { OtherLists } from '../features/lists/other-lists'
import { DragPage } from '../features/saved/list-page'
import { paste } from '../features/app/place-store'
import { PartTitle } from '../features/app/top-bar'
import { Button } from '../ui/button'
import { Notice, Stack } from '../ui/layout'
import { Text } from '../ui/text'
import { useScrollPlace } from './scroll-place'

/** How far down the user was before they opened another part. */
const downloadingPlace = { y: 0 }

/** What is being saved, what waits, and what became of the last one. */
export function DownloadingPage({ queue }: { queue: QueueState | null }) {
  const barSpace = useBarSpace()
  const isQuiet = useIsQuiet()
  const scroll = useScrollPlace(downloadingPlace)
  return (
    <DragPage name="downloading" scroll={scroll} place={downloadingPlace} below={barSpace}>
      {(props) => (
        <ScrollView {...props} contentContainerStyle={{ paddingBottom: barSpace }}>
          <PartTitle title="Downloading" />
          <View style={{ width: '100%', maxWidth: 640, gap: 24 }}>
            <DownloadingNow />
            <Stack gap={24} style={{ paddingHorizontal: 20 }}>
              <LastDownload />
              {queue && <QueueNotices queue={queue} />}
              {queue && <NextList queue={queue} />}
              {isQuiet && (
                <Notice action={<Button onPress={() => void paste()}>Paste a link</Button>}>
                  <Text>What is being saved, and what waits, will be here.</Text>
                </Notice>
              )}
              <OtherLists />
            </Stack>
          </View>
        </ScrollView>
      )}
    </DragPage>
  )
}
