import { QUESTION, SEE_ALL } from '@shared/facts/usage/question'
import { useUsageStore } from '@shared/ui/usage/usage-store'
import { useEffect, useState } from 'react'
import type { ViewStyle } from 'react-native'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status } from '../../ui/text'
import { UsageList } from './usage-list'

/** Half of the line each, or a line of its own where the letters are large. */
const HALF: ViewStyle = { flexGrow: 1, flexBasis: 130 }

/** Asks once whether Grabmux may say how it is used. Both answers look the same, and no answer is no yes. */
export function UsageCard({ leave }: { leave: () => void }) {
  const { asked, answer } = useUsageStore()
  const [isOpen, setIsOpen] = useState(false)
  useEffect(asked, [asked])
  const choose = (isYes: boolean) => void answer(isYes).then(leave)
  const close = () => setIsOpen(false)
  return (
    <>
      <Notice
        action={
          <>
            <Button style={HALF} onPress={() => choose(true)}>
              {QUESTION.yes}
            </Button>
            <Button style={HALF} onPress={() => choose(false)}>
              {QUESTION.no}
            </Button>
            <Button variant="plain" onPress={() => setIsOpen(true)}>
              {SEE_ALL}
            </Button>
          </>
        }
      >
        <Status>{QUESTION.text}</Status>
      </Notice>
      {isOpen && (
        <Sheet label={SEE_ALL} onClose={close}>
          <SheetTitle title={SEE_ALL} onClose={close} />
          <UsageList />
        </Sheet>
      )}
    </>
  )
}
