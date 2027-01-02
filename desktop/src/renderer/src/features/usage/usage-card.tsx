import { useEffect, useId, useState } from 'react'
import { QUESTION, SEE_ALL } from '@shared/facts/usage/question'
import { useUsageStore } from '@shared/ui/usage/usage-store'
import { Button } from '@/ui/button'
import { Notice } from '@/ui/notice'
import { UsageList } from './usage-list'

/** Asks once whether Grabmux may say how it is used. Both answers look the same, and no answer is no yes. */
export function UsageCard({ leave }: { leave: () => void }) {
  const { asked, answer } = useUsageStore()
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  useEffect(asked, [asked])
  const choose = (isYes: boolean) => void answer(isYes).then(leave)
  return (
    <Notice
      label="Question about your use"
      buttons={
        <>
          <Button className="min-w-30" onClick={() => choose(true)}>
            {QUESTION.yes}
          </Button>
          <Button className="min-w-30" onClick={() => choose(false)}>
            {QUESTION.no}
          </Button>
        </>
      }
    >
      <p role="status" className="max-w-[62ch]">
        {QUESTION.text}
      </p>
      <Button
        variant="plain"
        className="mt-1 -ml-3"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
      >
        {SEE_ALL}
      </Button>
      {isOpen && (
        <div id={id} className="pt-2">
          <UsageList />
        </div>
      )}
    </Notice>
  )
}
