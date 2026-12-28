import type { DownloadEvent, Progress } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { formatDuration } from '@shared/common/format-duration'
import { formatTimeLeft } from '@shared/facts/downloads/format-time-left'
import { AppRegistry } from 'react-native'
import engine from '../../modules/grabmux-engine'

const TASK = 'GrabmuxWork'
/** Android itself drops notifications that change more often. */
const EVERY_MS = 1000
const CANCEL = 'Cancel'
/** Of a recording, nothing is lost with it. */
const FINISH = 'Stop and save'

let endTask: (() => void) | undefined

/**
 * While this task has not ended, the timers of React Native go on when another app is in front.
 * The native part starts it together with the foreground service.
 */
export function registerWorkTask(): void {
  AppRegistry.registerHeadlessTask(
    TASK,
    () => () =>
      new Promise<void>((done) => {
        endTask?.()
        endTask = done
      }),
  )
}

function textOf({ percent, step, secondsLeft, retry, recorded }: Progress): string {
  if (recorded) {
    return `Recording, ${formatDuration(recorded.seconds)}, ${formatBytes(recorded.bytes)}`
  }
  if (retry) return `The connection was lost. Trying again (${retry.attempt} of ${retry.of}).`
  if (step === 'merging') return 'Joining picture and sound'
  if (step === 'checking') return 'Checking the finished file'
  if (step === 'subtitles') return 'Saving subtitles'
  return [
    percent === null ? 'Size unknown' : `${Math.floor(percent)}%`,
    secondsLeft !== null && formatTimeLeft(secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}

/**
 * Keeps the work going behind other apps, and shows it in a notification. Android has no
 * taskbar, so this is also where the progress is.
 */
export class WorkNotice {
  isShown = false
  private shownAt = 0
  private isOver = false
  /** What it says now. Android redraws all notifications for each change. */
  private said = ''

  constructor(
    /** The title of the video that is being saved. */
    private readonly title: () => string | undefined,
    onCancel: () => void,
    /** Called when Android ends the work behind other apps for this day. */
    onTimeOver: () => void,
  ) {
    engine.addListener('onCancelWork', onCancel)
    // Android ends the service itself.
    engine.addListener('onWorkTimeOver', () => {
      this.isShown = false
      this.isOver = true
      endTask?.()
      onTimeOver()
    })
  }

  /** The user is back in the app, and with that Android starts to count again. */
  goOn(): void {
    this.isOver = false
  }

  /** Told after everything that can start or end a download. */
  readonly keepAwake = (hasWork: boolean): void => {
    if (hasWork === this.isShown) return
    if (!hasWork) {
      this.isShown = false
      this.isOver = false
      endTask?.()
      endTask = undefined
      void engine.endWork().catch(() => undefined)
      return
    }
    if (this.isOver) return
    this.isShown = true
    this.shownAt = 0
    this.said = ''
    // Android refuses this when the app is not in front. The download still runs.
    void engine.startWork(this.name(), 'Getting ready', null, CANCEL).catch(() => {
      this.isShown = false
    })
  }

  show(event: DownloadEvent): void {
    if (event.type !== 'progress' || !this.isShown) return
    if (Date.now() - this.shownAt < EVERY_MS) return
    const { progress } = event
    const now = [this.name(), textOf(progress), progress.percent] as const
    if (now.join('\n') === this.said) return
    this.shownAt = Date.now()
    this.said = now.join('\n')
    void engine.updateWork(...now, progress.recorded ? FINISH : CANCEL).catch(() => undefined)
  }

  /** Nothing is being downloaded, so there is nothing to cancel. */
  wait(title: string, message: string): void {
    if (!this.isShown || message === this.said) return
    this.said = message
    void engine.updateWork(title, message, null, null).catch(() => undefined)
  }

  /** Nothing is being downloaded, but Grabmux has to look again later. */
  waitToLook(isInLists: boolean): void {
    const what = isInLists ? 'for new videos in your lists' : 'whether a stream has started'
    this.wait(isInLists ? 'Grabmux looks' : 'Grabmux waits', `It looks ${what}.`)
  }

  private name(): string {
    return this.title() ?? 'Downloading'
  }
}
