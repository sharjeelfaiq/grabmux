import { FUNCTIONS } from '@shared/facts/app/functions'
import { useAppStore } from '@shared/ui/app/app-store'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import type { SignState } from '../../../modules/grabmux-engine/notices'
import { Refused } from './refused'
import { SwitchLine } from '../../ui/rows/line'

/** Only where Android has such a sign, which begins with Android 16. */
export function StatusBarSetting({ isOn }: { isOn: boolean }) {
  const setStatusBar = useAppStore((state) => state.setStatusBar)
  const [sign, setSign] = useState<SignState>('missing')
  useEffect(() => {
    const look = () => void engine.signState().then(setSign)
    look()
    // The user may have changed it in Android's own settings.
    const change = AppState.addEventListener('change', look)
    return () => change.remove()
  }, [])
  if (sign === 'missing') return null
  return (
    <>
      <SwitchLine
        name={FUNCTIONS.statusBar.name}
        note="The percentage of a download that you just started, also on the lock screen."
        isOn={isOn}
        onChange={(isOn) => void setStatusBar(isOn)}
      />
      {isOn && sign === 'refused' && (
        <Refused what="to show it there" onOpen={() => void engine.openSignSettings()} />
      )}
    </>
  )
}
