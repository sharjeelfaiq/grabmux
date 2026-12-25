import { formatBytes } from '@shared/format-bytes'
import { qualityName } from '@shared/quality'
import { useDownloadStore } from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useUnfinishedStore } from '@shared/ui/unfinished-store'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Card, Lines, Stack, Wrap } from '../ui/layout'
import { Alert, Text } from '../ui/text'

/** Downloads that a restart, a crash or a lost connection stopped before the end. */
export function UnfinishedDownloads() {
  const { items, problem, goOn, remove } = useUnfinishedStore()
  const isDownloading = useDownloadStore(({ download }) => download.status === 'running')
  const isQueueRunning = useQueueStore(({ queue }) => queue?.isRunning === true)
  const isBusy = isDownloading || isQueueRunning
  if (items.length === 0 && !problem) return null
  return (
    <Stack gap={8} style={{ marginTop: 28 }}>
      <Text isBold accessibilityRole="header">
        Unfinished downloads
      </Text>
      {isBusy && (
        <Text tone="muted">You can continue these when the current download has ended.</Text>
      )}
      {problem && <Alert>{problem}</Alert>}
      {items.length > 0 && (
        <Card>
          <Lines>
            {items.map((item) => (
              <View key={item.id} style={{ padding: 14, gap: 10 }}>
                <View>
                  <Text isBold numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text tone="muted">
                    {qualityName(item.quality)}, {formatBytes(item.bytes)} on this phone
                  </Text>
                </View>
                <Wrap>
                  <Button
                    accessibilityLabel={`Continue: ${item.title}`}
                    disabled={isBusy}
                    onPress={() => void goOn(item)}
                  >
                    Continue
                  </Button>
                  <Button
                    accessibilityLabel={`Delete files: ${item.title}`}
                    onPress={() => void remove(item.id)}
                  >
                    Delete files
                  </Button>
                </Wrap>
              </View>
            ))}
          </Lines>
        </Card>
      )}
    </Stack>
  )
}
