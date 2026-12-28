import type { QueueState } from '@shared/api'
import { cutOffTexts } from '@shared/ui/problems/cut-off'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useState } from 'react'
import { View } from 'react-native'
import { openPhoneSettings, phoneSteps } from '../app/phone-steps'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status, Text } from '../../ui/text'

/** Grabmux was stopped while it was saving something. One press goes on with all of it. */
export function CutOffNotice() {
  const cutOff = useQueueStore(({ queue }) => queue?.cutOff)
  return cutOff ? <CutOff cutOff={cutOff} /> : null
}

function CutOff({ cutOff }: { cutOff: NonNullable<QueueState['cutOff']> }) {
  const end = useQueueStore((state) => state.endCutOff)
  const [hasSteps, setHasSteps] = useState(false)
  const { message, note } = cutOffTexts(cutOff)
  return (
    <Notice
      action={
        <>
          <Button variant="default" onPress={() => void end(true)}>
            Continue all
          </Button>
          <Button onPress={() => void end(false)}>Not now</Button>
          {cutOff.by === 'system' && !hasSteps && (
            <Button variant="plain" onPress={() => setHasSteps(true)}>
              How to prevent it
            </Button>
          )}
        </>
      }
    >
      <View>
        <Text isBold>{message}</Text>
        <Status>{note}</Status>
      </View>
      {hasSteps && (
        <View style={{ gap: 6 }}>
          {phoneSteps().map((step, index) => (
            <Text key={step}>
              {index + 1}. {step}
            </Text>
          ))}
          <Text tone="muted">The names can be a little different on your phone.</Text>
          <Button onPress={openPhoneSettings}>Open settings for Grabmux</Button>
        </View>
      )}
    </Notice>
  )
}
