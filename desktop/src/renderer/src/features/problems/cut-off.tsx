import type { QueueState } from '@shared/api'
import { cutOffTexts } from '@shared/ui/problems/cut-off'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { Button } from '@/ui/button'
import { Notice } from '@/ui/notice'

/** Grabmux was stopped while it was saving something. One press goes on with all of it. */
export function CutOffNotice() {
  const cutOff = useQueueStore(({ queue }) => queue?.cutOff)
  return cutOff ? <CutOff cutOff={cutOff} /> : null
}

function CutOff({ cutOff }: { cutOff: NonNullable<QueueState['cutOff']> }) {
  const end = useQueueStore((state) => state.endCutOff)
  const { message, note } = cutOffTexts(cutOff)
  return (
    <Notice
      label="Stopped downloads"
      isProblem
      buttons={
        <>
          <Button variant="default" onClick={() => void end(true)}>
            Continue all
          </Button>
          <Button onClick={() => void end(false)}>Not now</Button>
        </>
      }
    >
      <div role="status">
        <p className="font-semibold">{message}</p>
        <p>{note}</p>
      </div>
    </Notice>
  )
}
