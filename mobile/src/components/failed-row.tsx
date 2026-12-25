import type { FailedList } from '@shared/api'
import { useCopied, useFailedRow } from '@shared/ui/history-list'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Wrap } from '../ui/layout'
import { Status, Text } from '../ui/text'
import { LogButtons } from './failure-message'
import { MoreActions } from './more-actions'
import { VideoLine } from './video-line'

/** A download in the history that failed, with its reason. */
export function FailedRow({ item }: { item: FailedList[number] }) {
  const { reason, message, again, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  const link = (name: string, onPress: () => void) => (
    <Button variant="link" accessibilityLabel={`${name}: ${title}`} onPress={onPress}>
      {name}
    </Button>
  )
  return (
    <View style={{ padding: 14, paddingBottom: 6, gap: 6 }}>
      <VideoLine item={item} time={item.failedAt} />
      <Text tone="error">{reason}</Text>
      <Text size="small" tone="muted">
        {message}
      </Text>
      {again && <Status>{again}</Status>}
      <Wrap gap={0} style={{ marginLeft: -8 }}>
        {!again && link('Try again', retry)}
        <MoreActions title={title}>
          {link('Copy link', copyLink)}
          {log && <LogButtons log={log} title={title} />}
          <Button variant="link" accessibilityLabel={`Remove from list: ${title}`} onPress={remove}>
            Remove
          </Button>
        </MoreActions>
      </Wrap>
      {note && (
        <Status tone="muted" style={{ paddingBottom: 6 }}>
          {note}
        </Status>
      )}
    </View>
  )
}
