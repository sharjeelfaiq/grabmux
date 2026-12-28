import { formatBytes } from '@shared/common/format-bytes'
import { qualityName } from '@shared/facts/video/quality'
import { useIsDownloading } from '@shared/ui/downloads/running-now'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'
import { Stack } from '../../ui/layout'
import { Entry } from '../../ui/rows/entry'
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
      {items.map((item) => (
        <Entry
          key={item.id}
          title={item.title}
          deeds={[
            {
              name: item.isRecording ? 'Save recording' : 'Continue',
              isOff: isBusy,
              run: () => void (item.isRecording ? saveRecording(item) : goOn(item)),
            },
            { name: 'Delete files', isDeleting: true, run: () => void remove(item.id) },
          ]}
        >
          <Text tone="muted">
            {qualityName(item.quality)}, {formatBytes(item.bytes)} on this phone
          </Text>
        </Entry>
      ))}
    </Stack>
  )
}
