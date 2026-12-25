import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { allReadings, useReadingTimes } from '../store/reading-times'
import { Button } from '../ui/button'
import { Status, Text } from '../ui/text'
import { Notice } from './notice'

/** Only in the test app. */
export function ReadingTimes() {
  const { readings } = useReadingTimes()
  const [copied, setCopied] = useState(0)
  const last = readings.at(-1)
  if (!last) return null
  const copy = async () => {
    await Clipboard.setStringAsync(allReadings())
    setCopied(readings.length)
  }
  return (
    <Notice action={<Button onPress={() => void copy()}>Copy times</Button>}>
      <Text>Reading the details took {last.seconds.toFixed(1)} s.</Text>
      <Status tone="muted">
        {copied === readings.length
          ? 'Copied. No link or title is in it.'
          : `Videos measured: ${readings.length}`}
      </Status>
    </Notice>
  )
}
