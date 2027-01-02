import { formatBytes } from '@shared/common/format-bytes'
import { countFiles } from '@shared/facts/parts/split'
import { dayInSentence } from '@shared/ui/common/date-text'
import type { Asked, HandedOverReply, Offer } from '../../backend/hand-over'
import { GOOGLE_DRIVE, MOST } from '../saved/share'

const LEFT_OUT =
  'Restore copies them back, also on another phone or PC. Sign-ins, logs, separate subtitle files and the texts of videos are left out. Whoever can open the backup can see your videos and your list.'

/** What the function does on this phone. */
export const backUpNote = (hasDrive: boolean): string =>
  hasDrive
    ? `Back up hands your list and your saved files to the Google Drive app. You choose the account and the folder there and press Save. ${LEFT_OUT}`
    : `Google Drive is not on this phone, so Back up opens the Share menu. You choose there which app takes your list and your saved files. ${LEFT_OUT}`

export const RESTORE_NOTE = [
  'Android opens its own window for choosing files. Open its menu, choose Google Drive and go to the folder of your backup. Hold one file to choose several.',
  'Choose every file that begins with Grabmux backup, and all videos, sounds and pictures. You can add more afterwards.',
]

const appOf = (isDrive: boolean) => (isDrive ? GOOGLE_DRIVE : 'the other app')

/** What the user reads before the first files are handed over. */
export function offerTexts(
  { isDrive, fresh, earlier, lastAt, stepsFor }: Offer,
  withEarlier: boolean,
) {
  const last = `your last backup${lastAt === null ? '' : ` ${dayInSentence(lastAt)}`}`
  const isFirst = earlier.files === 0
  const count = fresh.files + (withEarlier ? earlier.files : 0)
  const steps = stepsFor(count)
  const isOne = fresh.files === 1
  const whatIsNew = isFirst
    ? `${countFiles(fresh.files)}, ${formatBytes(fresh.bytes)}, and your list.`
    : fresh.files === 0
      ? `Nothing is new since ${last}.`
      : `${countFiles(fresh.files)} ${isOne ? 'is' : 'are'} new since ${last}, ${formatBytes(fresh.bytes)}. Your list goes with ${isOne ? 'it' : 'them'}.`
  const lines =
    isFirst && fresh.files === 0
      ? ['There are no saved files to back up yet.']
      : [
          whatIsNew,
          count > 0 &&
            steps > 1 &&
            `Android hands over at most ${MOST} files at once, so this takes ${steps} steps.`,
          isDrive && 'A free Google account has room for 15 GB in all.',
        ].filter((line) => line !== false)
  return {
    lines,
    earlier: isFirst
      ? null
      : `Also the ${countFiles(earlier.files)} of earlier backups, ${formatBytes(earlier.bytes)}`,
    button: isDrive ? 'Open Google Drive' : 'Open the Share menu',
    canStart: count > 0,
  }
}

/** After each group, because Android does not tell what the other app did. */
export function questionTexts({ isDrive, files, step, steps, isFromBefore }: Asked) {
  const what = `${countFiles(files)}${step === 1 ? ' and your list' : ''}`
  const where = steps > 1 ? `, step ${step} of ${steps}` : ''
  const app = appOf(isDrive)
  return {
    title: `Did ${app} save them?`,
    lines: [
      isFromBefore
        ? `Before Grabmux closed, it handed ${what} to ${app}${where}.`
        : `Handed to ${app}: ${what}${where}.`,
      `Grabmux cannot see what ${app} did. Choose Yes only if you pressed Save there.`,
    ],
  }
}

/** Null if there was nothing to stop. */
export function endText(
  reply: Extract<HandedOverReply, { status: 'done' | 'stopped' }>,
): string | null {
  if (reply.status === 'done') {
    const wait = reply.isDrive ? 'Google Drive may still need time for them. ' : ''
    return `Handed to ${appOf(reply.isDrive)}: ${countFiles(reply.files)} and your list. ${wait}Look there before you delete anything on this phone.`
  }
  const { done, all, waiting } = reply
  if (all === 0) return null
  const left = all - done
  const next =
    waiting === left ? ` The other ${left} ${left === 1 ? 'comes' : 'come'} first next time.` : ''
  if (done === 0) return `Stopped. None of the ${countFiles(all)} counts as backed up.`
  return `You stopped after ${done} of ${countFiles(all)}.${next}`
}
