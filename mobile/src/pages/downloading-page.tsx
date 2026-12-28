import type { QueueState } from '@shared/api'
import { useIsQuiet } from '@shared/ui/app/home'
import { ScrollView, View } from 'react-native'
import { useBarSpace } from '../components/bottom-bar'
import { LastDownload } from '../components/last-download'
import { NextList, QueueNotices } from '../components/next-list'
import { DownloadingNow } from '../components/now'
import { OtherLists } from '../components/other-lists'
import { PartTitle } from '../components/top-bar'
import { Stack } from '../ui/layout'
import { Text } from '../ui/text'

/** What is being saved, what waits, and what became of the last one. */
export function DownloadingPage({ queue }: { queue: QueueState | null }) {
  const barSpace = useBarSpace()
  const isQuiet = useIsQuiet()
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: barSpace }}>
      <PartTitle title="Downloading" />
      <View style={{ width: '100%', maxWidth: 640, gap: 24 }}>
        <DownloadingNow />
        <Stack gap={24} style={{ paddingHorizontal: 20 }}>
          <LastDownload />
          {queue && <QueueNotices queue={queue} />}
          {queue && <NextList queue={queue} />}
          {isQuiet && (
            <Text tone="muted">Nothing is being saved. Copy a link and press Paste.</Text>
          )}
          <OtherLists />
        </Stack>
      </View>
    </ScrollView>
  )
}
