import type { FailureKind } from '@shared/facts/problems/failures'
import { isKnown, type Site } from '@shared/facts/sites/sites'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import type { FailedDownload } from './download-video'
import { folderExists, isAtFatLimit, isTooFull } from '@shared/backend/files/folders'

/** Its files are of no use, so it has to begin again. */
export const isDamage = async (result: FailedDownload): Promise<boolean> =>
  result.step === 'check' ? !('isWhole' in result.problem) : (await kindOf(result)) === 'merge'

/** Why the download of a video from this site failed. */
export async function failureKind(result: FailedDownload, site: Site): Promise<FailureKind> {
  const kind = await kindOf(result)
  // Its details were read, so there is a video. The site sent something else in its place, like a page.
  return kind === 'no-video' && result.step === 'download' && isKnown(site) ? 'server' : kind
}

async function kindOf(result: FailedDownload): Promise<FailureKind> {
  if (result.step === 'check') return 'check'
  const kind = classifyFailure(result.output)
  // Windows says in both cases that the drive is full.
  if (kind === 'disk-full' && (await isAtFatLimit(result.workFolder).catch(() => false))) {
    return 'file-too-large'
  }
  if (result.step === 'files') return kind === 'unknown' ? 'no-files' : kind
  if (result.step === 'download' || kind === 'disk-full' || kind === 'engine') return kind
  if (!(await folderExists(result.workFolder))) return 'folder'
  // FFmpeg does not always say that the drive is full.
  return (await isTooFull(result.workFolder).catch(() => false)) ? 'disk-full' : 'merge'
}
