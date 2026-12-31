import { savedSizes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import { APP_NAME } from '@shared/app-info'
import type { HandedOver, PlaceInBackup } from '@shared/backend/database/handed-over'
import type { BackendOptions } from '@shared/backend/options'
import { isSafeName } from '@shared/backend/send/safe-name'
import { entriesOf } from '@shared/backend/settings/backup-entries'
import { writeBackup } from '@shared/backend/settings/backup-file'
import native from '../../modules/grabmux-engine/backup'
import { MOST, openDrive, share } from '../features/saved/share'
import { savedFile } from '../platform/saving'
import { filesFrom, nextGroup, stepsFor } from './hand-over-groups'
import { timeInName } from './time-in-name'

interface Amount {
  files: number
  bytes: number
}

/** What a backup would hand over, for the question before it. */
export interface Offer {
  isDrive: boolean
  fresh: Amount
  /** What earlier backups have already. */
  earlier: Amount
  lastAt: number | null
  /** With or without those of earlier backups. */
  stepsFor: (files: number) => number
}

/** What the user is asked after each group. */
export interface Asked extends HandedOver {
  /** Grabmux was closed since then. */
  isFromBefore: boolean
}

export type HandedOverReply =
  | { status: 'asked'; asked: Asked }
  | { status: 'done'; isDrive: boolean; files: number }
  /** "waiting" are the files that no backup has yet. */
  | { status: 'stopped'; done: number; all: number; waiting: number }
  | { status: 'failed'; message: string }

/** The number of a video that was removed goes to the next one, and nobody has handed over that one. */
const idOf = ({ id, finishedAt }: { id: number; finishedAt: number }) => `${id} ${finishedAt}`

const NO_FILES = 'There are no saved files to back up yet.'
const NO_LIST = 'The list could not be written. Free some space on this phone, then back up again.'

/**
 * Backs up by handing files to the app of Google Drive, or to another one from the Share menu. Android gives no app a
 * folder of Drive, and tells nobody whether the files were saved there. So the user is asked after each group.
 */
export class HandOver {
  /** Of the group that was handed over since Grabmux was started. */
  private hasAsked = false

  constructor(private readonly options: Pick<BackendOptions, 'history' | 'settings'>) {}

  /** What the user has not answered yet. */
  asked(): Asked | null {
    const { handedOver } = this.options.settings
    return handedOver && { ...handedOver, isFromBefore: !this.hasAsked }
  }

  async offer(): Promise<Offer> {
    const videos = await this.videos()
    const amount = (isBackedUp: boolean): Amount => {
      const files = videos.flatMap((one) => (one.isBackedUp === isBackedUp ? one.files : []))
      return { files: files.length, bytes: files.reduce((sum, { bytes }) => sum + bytes, 0) }
    }
    return {
      isDrive: native.hasDrive(),
      fresh: amount(false),
      earlier: amount(true),
      lastAt: this.options.settings.lastBackupAt,
      stepsFor: (files) => stepsFor(files, MOST),
    }
  }

  /** Hands over the first group with the list. */
  async start(withEarlier: boolean): Promise<HandedOverReply> {
    const videos = await this.videos()
    const wanted = videos.filter(({ isBackedUp }) => withEarlier || !isBackedUp)
    if (wanted.length === 0) return { status: 'failed', message: NO_FILES }
    return this.hand({ ids: wanted.map(({ id }) => id), skip: 0 }, 1, 0)
  }

  /** The other app has saved the last group. Goes on with the next one, or ends. */
  async yes(): Promise<HandedOverReply> {
    const { settings, history } = this.options
    const { handedOver: last } = settings
    if (!last) return this.stop()
    const whole = new Set(last.whole)
    history.backedUp(history.list().flatMap((video) => (whole.has(idOf(video)) ? video.id : [])))
    const done = last.done + last.files
    if (last.next.ids.length > 0) return this.hand(last.next, last.step + 1, done)
    return this.end(last.isDrive, done)
  }

  /** The same group once more, without the files that were deleted meanwhile. */
  async no(): Promise<HandedOverReply> {
    const { handedOver: last } = this.options.settings
    if (!last) return this.stop()
    return this.hand(last.from, last.step, last.done)
  }

  /** What was not answered with yes comes first next time. */
  async stop(): Promise<HandedOverReply> {
    const { done, all } = this.options.settings.handedOver ?? { done: 0, all: 0 }
    this.options.settings.handedOver = null
    return { status: 'stopped', done, all, waiting: (await this.offer()).fresh.files }
  }

  private end(isDrive: boolean, files: number): HandedOverReply {
    const { settings } = this.options
    settings.handedOver = null
    settings.lastBackupAt = Date.now()
    return { status: 'done', isDrive, files }
  }

  private async hand(from: PlaceInBackup, step: number, done: number): Promise<HandedOverReply> {
    const { settings } = this.options
    const left = filesFrom(await this.videos(), from)
    const { files, whole, next } = nextGroup(left, step === 1 ? MOST - 1 : MOST)
    let isDrive = native.hasDrive()
    // Everything that was still to come was deleted meanwhile.
    if (files.length === 0) return done > 0 ? this.end(isDrive, done) : this.stop()
    const all = done + left.reduce((sum, video) => sum + video.files.length, 0)
    const steps = Math.max(step, stepsFor(all, MOST))
    const keep = () => {
      const counts = { step, steps, files: files.length, done, all }
      settings.handedOver = { isDrive, ...counts, from, whole, next }
    }
    let problem: string | null
    try {
      const sent = step === 1 ? [await this.writeList(), ...files] : files
      // Before the other app opens, because Android can end Grabmux behind it.
      keep()
      this.hasAsked = true
      isDrive = isDrive && (await openDrive(sent))
      problem = isDrive ? null : await share(...sent)
    } catch {
      problem = NO_LIST
    }
    if (problem !== null) {
      settings.handedOver = null
      return { status: 'failed', message: problem }
    }
    keep()
    return { status: 'asked', asked: this.asked()! }
  }

  /** The saved videos with those of their files that are there, the newest one first. */
  private async videos() {
    const items = this.options.history.list()
    const files = items.map(({ file, files }) => files?.map((one) => one.file) ?? [file])
    const sizes = await savedSizes(files.flat())
    let next = 0
    // Two entries can have the same file, and the other app would keep it twice.
    const seen = new Set<string>()
    return items.flatMap((item, index) => {
      const there = files[index]!.flatMap((file, at) => {
        const bytes = sizes[next++]
        if (!bytes || seen.has(file) || !isSafeName(savedFile(file).name)) return []
        seen.add(file)
        return [{ at, file, bytes }]
      })
      return there.length > 0 ? [{ id: idOf(item), isBackedUp: item.isBackedUp, files: there }] : []
    })
  }

  /** The list has a new name each time, because nothing in Google Drive can be replaced from here. */
  private async writeList(): Promise<string> {
    const { settings } = this.options
    const madeAt = Date.now()
    const text = await writeBackup({
      ...{ madeAt, system: SYSTEM, settings: settings.get(), ...(await entriesOf(this.options)) },
      ...{ endedHints: settings.guide.ended, texts: [], descriptions: [] },
    })
    const name = `${APP_NAME} backup ${timeInName(madeAt)}.json`
    return `${await native.writeList(name, text)}#${encodeURIComponent(name)}`
  }
}
