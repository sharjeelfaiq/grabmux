import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/** True while a screen reader is on. What comes and goes by itself stays for it. */
export function useScreenReader(): boolean {
  const [isOn, setIsOn] = useState(false)
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setIsOn)
    const change = AccessibilityInfo.addEventListener('screenReaderChanged', setIsOn)
    return () => change.remove()
  }, [])
  return isOn
}
