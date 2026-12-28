import type { FailureKind } from '@shared/facts/problems/failures'
import { explains, outageFix, outageText, outageTitle } from '@shared/facts/problems/outage'
import { useOutageStore } from '@shared/ui/problems/outage-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status, Text } from '../../ui/text'

/** A problem that everyone has, once at the top of the download page until it is closed. */
export function OutageTop() {
  const { news, close } = useOutageStore()
  // The message of a failure that it explains has the same words.
  const isBelow = useVideoStore(
    ({ state }) => state.status === 'failed' && explains(news, state.failure.kind),
  )
  if (!news || news.isClosed || isBelow) return null
  return (
    <Notice action={<Button onPress={() => void close()}>Close</Button>}>
      <View>
        <Text isBold>{outageTitle(news)}</Text>
        <Status>
          {outageText(news)} {outageFix(news)}
        </Status>
      </View>
    </Notice>
  )
}

/** The same in the message of a failure, if it explains this one. */
export function OutageNote({ kind }: { kind: FailureKind }) {
  const { news, load } = useOutageStore()
  // It may have begun since Grabmux was opened.
  useEffect(() => void load(), [load, kind])
  if (!explains(news, kind)) return null
  return (
    <View>
      <Text isBold>{outageTitle(news)}</Text>
      <Text>
        {outageText(news)} {outageFix(news)}
      </Text>
    </View>
  )
}
