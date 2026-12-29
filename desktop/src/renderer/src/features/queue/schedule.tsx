import { FUNCTIONS } from '@shared/facts/app/functions'
import type { QueueSchedule } from '@shared/api'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { scheduleTexts, useScheduleStore } from '@shared/ui/queue/schedule-store'
import { words } from '@shared/ui/common/words'
import { Block, RowBox } from '@/ui/block'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { NOTICE } from '@/ui/notice'
import { Switch } from '@/ui/switch'
import { Field } from '@/ui/text-field'
import { TickRow } from '@/ui/choice'

/** When the queue starts or pauses by itself, or why it did not. */
export function ScheduleNotice({ schedule }: { schedule: QueueSchedule }) {
  const goOn = useQueueStore((state) => state.start)
  const { open, cancel } = useScheduleStore()
  const { message, note, start, change, cancel: end } = scheduleTexts(schedule)
  return (
    <section aria-label={FUNCTIONS.startLater.name} className={NOTICE}>
      <div role="status" className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">{message}</p>
        <p>{note}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {start && (
          <Button variant="default" onClick={() => void goOn()}>
            {start}
          </Button>
        )}
        {change && <Button onClick={open}>{change}</Button>}
        {end && <Button onClick={() => void cancel()}>{end}</Button>}
      </div>
    </section>
  )
}

export function ScheduleDialog() {
  const store = useScheduleStore()
  const { isOpen, start, pause, staysAwake, problem, choose, save, close } = store
  if (!isOpen) return null
  return (
    <Dialog
      title={FUNCTIONS.startLater.name}
      onClose={close}
      onSubmit={() => void save()}
      buttons={
        <>
          <Button type="submit" variant="default">
            Set time
          </Button>
          <Button onClick={close}>Cancel</Button>
        </>
      }
    >
      <Field
        label="Start at"
        type="time"
        className="w-36 flex-none"
        value={start}
        problem={start === '' && problem}
        onChange={({ target }) => choose({ start: target.value })}
      />
      <Block>
        <RowBox className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span>Pause at another time</span>
            <Switch
              label="Pause at another time"
              isOn={pause !== null}
              onChange={(isOn) => choose({ pause: isOn ? '07:00' : null })}
            />
          </div>
          {pause !== null && (
            <Field
              label="Pause at"
              type="time"
              className="w-36 flex-none"
              value={pause}
              problem={start !== '' && pause === '' && problem}
              onChange={({ target }) => choose({ pause: target.value })}
            />
          )}
        </RowBox>
        <TickRow
          className="items-start py-3.5"
          checked={staysAwake}
          onChange={(staysAwake) => choose({ staysAwake })}
        >
          <span>
            Keep the PC awake until then
            <span className="block text-sm text-muted-foreground">
              Without this, Windows may go to sleep before, and the queue does not start.
            </span>
          </span>
        </TickRow>
      </Block>
      <p className="text-sm text-muted-foreground">{words.untilStart}</p>
      {problem && start !== '' && pause !== '' && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Dialog>
  )
}
