import { AppRegistry } from 'react-native'
import type { SendOptions } from '@shared/backend/send/sending'
import { WAYS } from '@shared/facts/send/ways'
import native from '../../../modules/grabmux-engine/sending'
import { keepScreenOn } from '../keep-screen-on'

export type Step = Parameters<SendOptions['keepAwake']>[0]

const TASK = 'GrabmuxSend'
let endTask: (() => void) | undefined

/** The same as registerWorkTask in work-notice.ts: until this task ends, timers go on behind other apps. */
export function registerSendTask(): void {
  const begin = () =>
    new Promise<void>((done) => {
      endTask?.()
      endTask = done
    })
  AppRegistry.registerHeadlessTask(TASK, () => begin)
}

/** Only for a device that the user has paired. Nobody else may keep a phone busy that was put away. */
export const isWithPaired = (step: Step) => ['ask', 'wait', 'moving'].includes(step)
/** With a dark screen, the phone would close its door and the code would lead nowhere. */
const showsCode = (step: Step) => ['code', 'compare'].includes(step)

/**
 * Hears each step, and keeps the phone at work from the first paired device to the end: with a service of Android, or
 * with a bright screen where Android refuses that.
 */
export function createSendService(): (step: Step) => void {
  let now: Step = 'closed'
  let isWanted = false
  let runs = false
  /** An answer to an older start says nothing about a newer one. */
  let starts = 0

  const show = () => keepScreenOn('sending', showsCode(now) || (now === 'moving' && !runs))
  const start = async () => {
    const mine = ++starts
    const isGood = await native.startService().then(
      () => true,
      () => false,
    )
    if (mine !== starts || !isWanted) return
    runs = isGood
    show()
  }
  const end = () => {
    runs = false
    endTask?.()
    endTask = undefined
    void native.endService().catch(() => undefined)
  }
  native.addListener('onServiceRefused', () => {
    runs = false
    show()
  })

  return (step) => {
    now = step
    const wasWanted = isWanted
    isWanted = WAYS.darkScreen && isWithPaired(step)
    if (isWanted && !wasWanted) void start()
    if (!isWanted && wasWanted) end()
    show()
  }
}
