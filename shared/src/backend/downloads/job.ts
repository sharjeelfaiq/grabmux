import type { DownloadEvent, StartReply } from '@shared/api'
import type { Naming } from '@shared/facts/files/naming'
import type { Part } from '@shared/facts/parts/part'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { SubtitleChoice } from '@shared/facts/text/subtitles'
import type { Chapter } from '@shared/backend/files/chapters'
import type { Cover } from '@shared/backend/files/cover'
import type { DownloadRequest } from './download-video'
import type { DownloadSettings } from '@shared/backend/video/download-settings'
import type { FileDetails } from '@shared/backend/files/file-details'
import type { ListPlace } from '@shared/backend/files/list-folder'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import type { SplitPlan } from '@shared/backend/parts/split-video'
import type { SponsorPlan } from '@shared/backend/parts/sponsor-parts'

/** What the user chose for one video. */
export interface DownloadChoice {
  quality: QualityChoice
  subtitles?: SubtitleChoice
  /** For a video of a list. */
  place?: ListPlace
  /** In place of the save folder from Settings. */
  folder?: string
}

/** What is needed to run a download, and to go on with it later. */
export interface Job extends DownloadChoice {
  details: VideoDetails
  /** How long the video really is, if the site was wrong. A new try begins with what the site says. */
  realSeconds?: number
  infoJson: string
  settings: DownloadSettings
  part?: Part
  /** Only the part is downloaded, and not the whole video. */
  fetchesPart?: boolean
  split?: SplitPlan
  sponsors?: SponsorPlan
  fileDetails?: FileDetails
  chapters?: Chapter[]
  cover?: Cover
  extras?: DownloadRequest['extras']
  saveFolder: string
  naming: Naming
  workFolder?: string
  mergeOnly?: boolean
}

/** The answer for the window, and the end of the download if it started. */
export interface Launched {
  reply: StartReply
  done?: Promise<DownloadEvent>
}

export const refused = (reply: Extract<StartReply, { ok: false }>): Launched => ({ reply })

export const busy = (): Launched =>
  refused({ ok: false, problem: 'busy', message: 'Another download is still running.' })

export const notInQueue = (): Launched =>
  refused({
    ok: false,
    problem: 'cannot-record',
    message: 'This is a live stream. Open its link on its own to record it.',
  })
