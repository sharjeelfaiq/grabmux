import { formatBytes } from '@shared/common/format-bytes'
import { qualityName } from '@shared/facts/video/quality'
import { useIsDownloading } from '@shared/ui/downloads/running-now'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Lines, Stack, Wrap } from '../../ui/layout'
import { Alert, Text } from '../../ui/text'

/** Downloads that a restart, a crash or a lost connection stopped before the end. */
export function UnfinishedDownloads() {
  const { items, problem, goOn, saveRecording, remove } = useUnfinishedStore()
  const isBusy = useIsDownloading()
  if (items.length === 0 && !problem) {
    return (
      <Text tone="muted">
        Every download is finished. One that is interrupted will be here, and you can continue it.
      </Text>
    )
  }
  return (
    <Stack gap={8}>
      {isBusy && (
        <Text tone="muted">You can continue these when the current download has ended.</Text>
      )}
      {problem && <Alert>{problem}</Alert>}
      {items.length > 0 && (
        <Lines>
          {items.map((item) => (
            <View key={item.id} style={{ paddingVertical: 12, gap: 4 }}>
              <View>
                <Text isBold numberOfLines={2}>
                  {item.title}
                </Text>
                <Text tone="muted">
                  {qualityName(item.quality)}, {formatBytes(item.bytes)} on this phone
                </Text>
              </View>
              <Wrap style={{ marginLeft: -8 }}>
                <Button
                  variant="plain"
                  accessibilityLabel={`${item.isRecording ? 'Save recording' : 'Continue'}: ${item.title}`}
                  disabled={isBusy}
                  onPress={() => void (item.isRecording ? saveRecording(item) : goOn(item))}
                >
                  {item.isRecording ? 'Save recording' : 'Continue'}
                </Button>
                <Button
                  variant="plain"
                  accessibilityLabel={`Delete files: ${item.title}`}
                  onPress={() => void remove(item.id)}
                >
                  Delete files
                </Button>
              </Wrap>
            </View>
          ))}
        </Lines>
      )}
    </Stack>
  )
}
