import type { BackupWorkState, RestoreContent } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { formatBytes } from '@shared/common/format-bytes'
import { dateInSentence } from '@shared/ui/common/date-text'
import { words } from '@shared/ui/common/words'

export const FOLDER_BACKUP_NOTE =
  'Copies the list of your saved videos and every saved video, sound and picture into a folder that you choose, for example in Google Drive or on another drive. Your files here stay as they are. Sign-ins, logs, separate subtitle files and the texts of videos are left out. Whoever can open the folder can see all of it.'

const files = (count: number) => `${count} ${count === 1 ? 'file' : 'files'}`
const device = () => `this ${words.thisDevice}`
const one = (count: number, single: string, several: string) => (count === 1 ? single : several)

/** What Grabmux cannot do for a backup in Google Drive. Nothing for another folder. */
export function driveTexts({ drive }: BackupWorkState, isSaveFolderInDrive: boolean): string[] {
  if (drive === null) return []
  const text =
    'Google Drive copies this folder to your account by itself. Grabmux cannot see when that is finished. The Google Drive icon beside the clock shows it.'
  const twice =
    'Your save folder is in Google Drive already, so a backup there keeps every file twice.'
  return isSaveFolderInDrive ? [text, twice] : [text]
}

/** What the user reads before a backup is brought back. */
export function restoreTexts({
  madeAt,
  system,
  badLists,
  videos,
  here,
  ready,
  bytes,
  missing,
  listed,
  changed,
}: RestoreContent) {
  const about = `This backup was made on ${system}, ${dateInSentence(madeAt)}.`
  const left = [
    changed > 0 &&
      `${files(changed)} ${one(changed, 'is not the one', 'are not the ones')} in the list, so ${one(changed, 'it stays', 'they stay')} out.`,
    badLists > 0 &&
      `${badLists} ${one(badLists, 'list', 'lists')} could not be read, so ${one(badLists, 'it was', 'they were')} left out.`,
  ]
  if (here === videos) {
    const text = `All of these videos are on ${device()} already.`
    return { canRestore: false, lines: [about, text, ...left].filter((line) => line !== false) }
  }
  const lines = [
    `${about} Nothing here is deleted or replaced.`,
    `${videos} saved ${one(videos, 'video is', 'videos are')} in it.${here > 0 ? ` ${here} ${one(here, 'is', 'are')} on ${device()} already.` : ''}`,
    ready > 0 && `${ready} will be copied to ${device()}, ${formatBytes(bytes)}.`,
    missing > 0 &&
      `${missing} ${one(missing, 'has', 'have')} no file here. ${
        listed === missing
          ? `${one(missing, 'It is', 'They are')} in your list already`
          : `${one(missing, 'It comes', 'They come')} into your list`
      }, where you can choose Download again.`,
    ...left,
  ]
  return {
    canRestore: ready > 0 || missing > listed,
    lines: lines.filter((line) => line !== false),
  }
}

/** What the page says while something is copied and afterwards. */
export function workTexts(work: BackupWorkState): { lines: string[]; problem: string | null } {
  const isBackup = work.what === 'backup'
  switch (work.step) {
    case 'idle':
      return { lines: [], problem: null }
    case 'looking':
      return { lines: ['Looking at your files'], problem: null }
    case 'copying':
      return { lines: isBackup ? copying(work) : restoring(work), problem: null }
    case 'failed':
      return { lines: isBackup ? left(work) : notRestored(work), problem: work.problem }
    case 'stopped':
    case 'done':
      return { lines: isBackup ? backupEnd(work) : restoreEnd(work), problem: null }
  }
}

const numberNow = ({ done, all }: BackupWorkState) => Math.min(done + 1, all)

const copying = (work: BackupWorkState) => [
  `Copying ${numberNow(work)} of ${work.all}${work.title === null ? '' : `: ${work.title}`}`,
  `${formatBytes(work.bytes)} of ${formatBytes(work.total)}. Keep Grabmux open.`,
]
const restoring = (work: BackupWorkState) => [
  `Restoring ${numberNow(work)} of ${work.all}${work.title === null ? '' : `: ${work.title}`}`,
  'Keep Grabmux open.',
]

function backupEnd(work: BackupWorkState): string[] {
  const { step, copied, there, all, tooLarge } = work
  if (step === 'stopped') {
    const how = all > 0 ? ` ${copied} of ${files(all)} ${one(all, 'is', 'are')} copied.` : ''
    return [`Stopped.${how} Press Back up now to go on.`, ...left(work)]
  }
  const known = there > 0 ? ` ${there} ${one(there, 'was', 'were')} there already.` : ''
  if (copied > 0) return [`${files(copied)} copied.${known}`, ...left(work)]
  const hasAll = all === 0 && there > 0 && tooLarge === 0
  const nothing = hasAll
    ? `Nothing new. ${there === 1 ? 'Your file is' : `All ${there} files are`} in the backup folder already.`
    : `Your list is copied, but no file.${known}`
  return [nothing, ...left(work)]
}

/** What a backup could not take along. */
const left = ({ gone, tooLarge, unread }: BackupWorkState): string[] =>
  [
    gone > 0 &&
      `${files(gone)} ${one(gone, 'is', 'are')} not on this PC any more, so ${one(gone, 'it was', 'they were')} left out.`,
    tooLarge > 0 &&
      `${files(tooLarge)} ${one(tooLarge, 'is', 'are')} over 4 GB, and this drive takes no file of that size. Choose a backup folder on another drive for ${one(tooLarge, 'it', 'them')}.`,
    unread > 0 && `${files(unread)} could not be copied.`,
  ].filter((line) => line !== false)

function restoreEnd(work: BackupWorkState): string[] {
  const { step, copied, missing } = work
  const restored =
    copied > 0
      ? `${countVideos(copied)} ${one(copied, 'was', 'were')} restored.`
      : 'No video was copied.'
  if (step === 'stopped') {
    return [`Stopped. ${restored} Restore again to go on.`, ...notRestored(work)]
  }
  const others =
    missing > 0
      ? ` ${missing} ${one(missing, 'has', 'have')} no file here. To get ${one(missing, 'it', 'them')}, choose Download again in ${one(missing, 'its', 'their')} menu.`
      : ''
  return [`${restored}${others}`, ...notRestored(work)]
}

/** What a restore had to leave out. */
const notRestored = ({ refused, unread, tooLarge }: BackupWorkState): string[] =>
  [
    refused > 0 &&
      `${files(refused)} ${one(refused, 'was', 'were')} left out, because ${one(refused, 'it is', 'they are')} no video, sound or picture.`,
    tooLarge > 0 &&
      `${files(tooLarge)} ${one(tooLarge, 'is', 'are')} over 4 GB, and the drive of the save folder takes no file of that size. Choose a save folder on another drive and restore again.`,
    unread > 0 &&
      `${files(unread)} could not be read. Check the backup and your internet connection, then restore again.`,
  ].filter((line) => line !== false)
