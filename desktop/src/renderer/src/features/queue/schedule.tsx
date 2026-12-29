import { FUNCTIONS } from '@shared/facts/app/functions'
import type { QueueSchedule } from '@shared/api'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { scheduleTexts, useScheduleStore } from '@shared/ui/queue/schedule-store'
import { words } from '@shared/ui/common/words'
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
    <Dialog title={FUNCTIONS.startLater.name} onClose={close}>
      <div className="mt-4">
        <Field
          label="Start at"
          type="time"
          className="w-36 flex-none"
          value={start}
          problem={start === '' && problem}
          onChange={({ target }) => choose({ start: target.value })}
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-4">
        <span>Pause at another time</span>
        <Switch
          label="Pause at another time"
          isOn={pause !== null}
          onChange={(isOn) => choose({ pause: isOn ? '07:00' : null })}
        />
      </div>
      {pause !== null && (
        <div className="mt-4">
          <Field
            label="Pause at"
            type="time"
            className="w-36 flex-none"
            value={pause}
            problem={start !== '' && pause === '' && problem}
            onChange={({ target }) => choose({ pause: target.value })}
          />
        </div>
      )}
      <TickRow
        className="mt-4 items-start"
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
      <p className="mt-4 text-sm text-muted-foreground">{words.untilStart}</p>
      {problem && start !== '' && pause !== '' && (
        <p role="alert" className="mt-4 text-destructive">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={() => void save()}>
          Set time
        </Button>
        <Button onClick={close}>Cancel</Button>
      </div>
    </Dialog>
  )
}
