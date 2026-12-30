import type { DownloadEvent, Progress } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { formatDuration } from '@shared/common/format-duration'
import { formatTimeLeft } from '@shared/facts/downloads/format-time-left'
import type { RunningWork } from '@shared/backend/app/running-work'
import type { PictureStore } from '@shared/backend/database/pictures'
import { AppRegistry } from 'react-native'
import engine from '../../modules/grabmux-engine'
import type { WorkFacts } from '../../modules/grabmux-engine/notices'
import { pictureText } from './end-notice'

const TASK = 'GrabmuxWork'
/** Android itself drops notifications that change more often. */
const EVERY_MS = 1000
const CANCEL = 'Cancel'
/** Of a recording, nothing is lost with it. */
const FINISH = 'Stop and save'
const PAUSE = 'Pause'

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

/** The status bar has room for about seven letters. Without a percentage, only the icon is there. */
function signOf({ percent, retry, recorded }: Progress): string | null {
  // It waits for a connection or for the stream.
  if (retry || recorded?.waits) return null
  if (recorded) return formatDuration(recorded.seconds)
  return percent === null ? '' : `${Math.floor(percent)}%`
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
  /** What it shows while it is in the status bar too. */
  private signed: WorkFacts | null = null
  /** The video whose picture it has. */
  private pictured: string | null = null

  constructor(
    private readonly work: () => Pick<
      RunningWork,
      'video' | 'canPause' | 'isAskedFor' | 'pause' | 'cancel'
    >,
    private readonly pictures: () => Pick<PictureStore, 'known'>,
    /** Whether the user wants to see it in the status bar too. */
    private readonly wantsSign: () => boolean,
    /** Called when Android ends the work behind other apps for this day. */
    onTimeOver: () => void,
  ) {
    engine.addListener('onCancelWork', () => void this.work().cancel())
    engine.addListener('onPauseWork', () => this.work().pause())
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
    this.signed = null
    this.showPicture()
    // Android refuses this when the app is not in front. The download still runs.
    void engine.startWork(this.facts('Getting ready', null, CANCEL)).catch(() => {
      this.isShown = false
    })
  }

  show(event: DownloadEvent): void {
    if (!this.isShown) return
    if (event.type !== 'progress') return this.takeSign()
    if (Date.now() - this.shownAt < EVERY_MS) return
    const { progress } = event
    const { percent, recorded } = progress
    const facts = this.facts(textOf(progress), percent, recorded ? FINISH : CANCEL)
    const isLive = this.work().isAskedFor && this.wantsSign()
    const now = { ...facts, sign: isLive ? signOf(progress) : null }
    const isNew = this.showPicture()
    if (JSON.stringify(now) === this.said && !isNew) return
    this.shownAt = Date.now()
    this.said = JSON.stringify(now)
    this.signed = now.sign === null ? null : now
    void engine.updateWork(now).catch(() => undefined)
  }

  /** The download has ended, and other work can keep the notification for hours. */
  private takeSign(): void {
    if (!this.signed) return
    const without = { ...this.signed, sign: null }
    this.signed = null
    this.said = JSON.stringify(without)
    void engine.updateWork(without).catch(() => undefined)
  }

  /** Nothing is being downloaded, so there is nothing to cancel. */
  wait(title: string, message: string): void {
    if (!this.isShown || message === this.said) return
    this.said = message
    this.signed = null
    this.showPicture(false)
    const words = { title, text: message, percent: null, pause: null, cancel: null }
    void engine.updateWork({ ...words, isMoving: false, sign: null }).catch(() => undefined)
  }

  /** Nothing is being downloaded, but Grabmux has to look again later. */
  waitToLook(isInLists: boolean): void {
    const what = isInLists ? 'for new videos in your lists' : 'whether a stream has started'
    this.wait(isInLists ? 'Grabmux looks' : 'Grabmux waits', `It looks ${what}.`)
  }

  private facts(text: string, percent: number | null, cancel: string): WorkFacts {
    const { video, canPause } = this.work()
    const title = video?.title ?? 'Downloading'
    const pause = canPause ? PAUSE : null
    return { title, text, percent, isMoving: true, pause, cancel, sign: null }
  }

  /** The picture can come later than the download begins. Answers whether there is another one now. */
  private showPicture(hasVideo = true): boolean {
    const id = (hasVideo && this.work().video?.id) || null
    if (id === this.pictured) return false
    const picture = id && pictureText(this.pictures(), id)
    // It keeps none of another video.
    if (!picture && this.pictured === null) return false
    this.pictured = picture ? id : null
    void engine.showWorkPicture(picture).catch(() => undefined)
    return true
  }
}
