import { useEffect, useEffectEvent, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/** Long enough to read two short sentences. */
const READ_MS = 4000

/** Closes something after a moment. Answers what to call when the user touches it, so that it stays. */
export function useClosesItself(isWanted: boolean, close: () => void): () => void {
  const [isTouched, setIsTouched] = useState(false)
  const isOn = isWanted && !isTouched
  const end = useEffectEvent(close)
  useEffect(() => {
    if (!isOn) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let isOver = false
    // Android makes it longer for people who need more time, and for a screen reader.
    void AccessibilityInfo.getRecommendedTimeoutMillis(READ_MS).then((ms) => {
      if (!isOver) timer = setTimeout(() => end(), ms)
    })
    return () => {
      isOver = true
      clearTimeout(timer)
    }
  }, [isOn])
  return () => setIsTouched(true)
}
