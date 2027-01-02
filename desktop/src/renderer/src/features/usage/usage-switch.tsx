import { SEE_ALL, SHARE_USE } from '@shared/facts/usage/question'
import { useUsageStore } from '@shared/ui/usage/usage-store'
import { Block } from '@/ui/rows/block'
import { SettingLine, SwitchLine } from '@/ui/rows/line'
import { UsageList } from './usage-list'

/** The same answer as in the question, to be changed at any time. */
export function UsageSwitch() {
  const { usage, answer } = useUsageStore()
  if (!usage) return null
  return (
    <Block>
      <SwitchLine {...SHARE_USE} isOn={usage.isOn} onChange={(isOn) => void answer(isOn)} />
      <SettingLine name={SEE_ALL}>
        <UsageList />
      </SettingLine>
    </Block>
  )
}
