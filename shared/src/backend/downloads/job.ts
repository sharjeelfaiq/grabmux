import type { DownloadEvent, StartReply } from '@shared/api'
import type { Naming } from '@shared/naming'
import type { Part } from '@shared/part'
import type { QualityChoice } from '@shared/quality'
import type { SubtitleChoice } from '@shared/subtitles'
import type { Chapter } from '../video/chapters'
import type { Cover } from '../video/cover'
import type { DownloadRequest } from '../video/download-video'
import type { DownloadSettings } from '../video/download-settings'
import type { FileDetails } from '../video/file-details'
import type { ListPlace } from '../video/list-folder'
import type { VideoDetails } from '../video/parse-details'
import type { SplitPlan } from '../video/split-video'
import type { SponsorPlan } from '../video/sponsor-parts'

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
